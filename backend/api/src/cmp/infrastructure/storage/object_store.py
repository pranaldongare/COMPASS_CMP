"""Object storage: MinIO, or any other S3-compatible store.

Selected with `STORAGE_BACKEND=object`. It keeps what the local backend
promises, because the rest of the system assumes it:

* **The reference stays relative.** `approvals/ab12…-x9.pdf`, exactly as the
  local backend produces. The endpoint, bucket and prefix belong to
  configuration, not to the database, so moving the files from disk to the
  bucket needs no migration: copy the upload root's tree under the prefix.
* **The client never chooses the key.** The name comes from `stored_name`.
* **A missing object raises `NotFound`.** Never empty bytes, which would pass
  for a zero-length proof.
* **Calls are bounded.** Connect and read timeouts, never infinite.
* **A rolled-back write leaves no object.** The row that names it was never
  committed, so the object goes too.

botocore alone, as for SMS: no boto3 and no transfer manager. Requests use
path-style addressing (`https://minio.example:9000/<bucket>/<key>`), which
MinIO serves without wildcard DNS.
"""

from __future__ import annotations

import re
from functools import cached_property
from typing import Any

from cmp.core.config import settings
from cmp.core.errors import NotFound, ServiceUnavailable
from cmp.core.logging import get_logger
from cmp.infrastructure.storage.local import stored_name

log = get_logger("cmp.infrastructure.storage.object")

#: What `save` produces: one subdirectory, one name, nothing that climbs.
_REFERENCE = re.compile(r"^[a-z0-9_-]+/[A-Za-z0-9_-]+(\.[A-Za-z0-9]{1,8})?$")

#: Error codes that mean the object is not there.
_MISSING = frozenset({"NoSuchKey", "404", "NotFound"})


class ObjectStorage:
    """Bytes in a bucket on MinIO (or S3), under an optional prefix."""

    def __init__(
        self,
        bucket: str,
        *,
        prefix: str = "",
        region: str | None = None,
        endpoint_url: str | None = None,
        access_key: str | None = None,
        secret_key: str | None = None,
        ca_bundle: str | None = None,
        timeout_s: float = 10.0,
        client: Any = None,
    ) -> None:
        self._bucket = bucket
        self._prefix = prefix.strip("/")
        self._region = region or "us-east-1"
        self._endpoint_url = endpoint_url or None
        self._access_key = access_key or None
        self._secret_key = secret_key or None
        self._ca_bundle = ca_bundle or None
        self._timeout_s = timeout_s
        if client is not None:
            self.__dict__["_client"] = client

    @cached_property
    def _client(self) -> Any:
        """Made on first use, so building the backend opens nothing and each
        Celery child makes its own after the fork. Without keys, botocore's
        usual chain (environment, profile, instance role) is used."""
        import botocore.session
        from botocore.config import Config

        return botocore.session.get_session().create_client(
            "s3",
            region_name=self._region,
            endpoint_url=self._endpoint_url,
            aws_access_key_id=self._access_key,
            aws_secret_access_key=self._secret_key,
            verify=self._ca_bundle if self._ca_bundle else True,
            config=Config(
                connect_timeout=self._timeout_s,
                read_timeout=self._timeout_s,
                retries={"mode": "standard", "total_max_attempts": 3},
                s3={"addressing_style": "path"},
                signature_version="s3v4",
                user_agent_extra="compass-cmp",
            ),
        )

    def _key(self, reference: str) -> str:
        if not _REFERENCE.match(reference):
            # A corrupted or hostile reference is not a read, as on disk.
            log.error("upload.bad_reference")
            raise NotFound("File")
        return f"{self._prefix}/{reference}" if self._prefix else reference

    def _unavailable(self, exc: BaseException) -> ServiceUnavailable:
        log.error("storage.unavailable", error=type(exc).__name__)
        return ServiceUnavailable("File storage is not reachable just now. Try again shortly.")

    def healthcheck(self) -> tuple[bool, str | None]:
        """For `/ready`: the bucket is reachable with these credentials.
        The detail never names the endpoint or the bucket: `/ready` is public."""
        from botocore import exceptions as aws

        try:
            self._client.head_bucket(Bucket=self._bucket)
        except aws.ClientError as exc:
            code = str(exc.response.get("Error", {}).get("Code", ""))
            if code in _MISSING or code == "NoSuchBucket":
                return False, "storage bucket does not exist"
            return False, "storage refused the credentials"
        except (aws.BotoCoreError, OSError):
            return False, "storage is not reachable"
        return True, None

    def save(self, payload: bytes, *, subdir: str, suggested_name: str) -> str:
        from botocore import exceptions as aws

        safe_subdir, name, digest = stored_name(
            payload, subdir=subdir, suggested_name=suggested_name
        )
        reference = f"{safe_subdir}/{name}"
        key = self._key(reference)
        try:
            self._client.put_object(
                Bucket=self._bucket,
                Key=key,
                Body=payload,
                ContentType="application/octet-stream",
                Metadata={"sha256": digest},
            )
        except (aws.BotoCoreError, aws.ClientError, OSError) as exc:
            raise self._unavailable(exc) from exc

        # As on disk: the row naming this object may still roll back, and an
        # object nothing names escapes every retention and erasure.
        from cmp.core import after_commit

        after_commit.on_rollback(lambda: self._remove_orphan(reference))
        log.info("upload.stored", reference=reference, bytes=len(payload), sha256=digest)
        return reference

    def read(self, reference: str) -> bytes:
        from botocore import exceptions as aws

        key = self._key(reference)
        try:
            answer = self._client.get_object(Bucket=self._bucket, Key=key)
            with answer["Body"] as body:
                data: bytes = body.read()
        except aws.ClientError as exc:
            if str(exc.response.get("Error", {}).get("Code", "")) in _MISSING:
                raise NotFound("File") from exc
            raise self._unavailable(exc) from exc
        except (aws.BotoCoreError, OSError) as exc:
            raise self._unavailable(exc) from exc
        return data

    def delete(self, reference: str) -> bool:
        """False if it was not there. S3 deletes answer the same either way,
        so the object is looked up first."""
        from botocore import exceptions as aws

        try:
            key = self._key(reference)
        except NotFound:
            return False
        try:
            self._client.head_object(Bucket=self._bucket, Key=key)
        except aws.ClientError as exc:
            if str(exc.response.get("Error", {}).get("Code", "")) in _MISSING:
                return False
            raise self._unavailable(exc) from exc
        except (aws.BotoCoreError, OSError) as exc:
            raise self._unavailable(exc) from exc
        try:
            self._client.delete_object(Bucket=self._bucket, Key=key)
        except (aws.BotoCoreError, aws.ClientError, OSError) as exc:
            raise self._unavailable(exc) from exc
        log.info("upload.deleted", reference=reference)
        return True

    def _remove_orphan(self, reference: str) -> None:
        try:
            self._client.delete_object(Bucket=self._bucket, Key=self._key(reference))
            log.info("upload.removed_after_rollback", reference=reference)
        except Exception as exc:
            log.error("upload.orphan_not_removed", error=type(exc).__name__)


def from_settings() -> ObjectStorage:
    """The backend `STORAGE_BACKEND=object` selects."""
    return ObjectStorage(
        bucket=settings.storage_bucket,
        prefix=settings.storage_prefix,
        region=settings.storage_region,
        endpoint_url=settings.storage_endpoint_url,
        access_key=settings.storage_access_key,
        secret_key=settings.storage_secret_key.get_secret_value(),
        ca_bundle=settings.storage_ca_bundle,
        timeout_s=settings.storage_timeout_s,
    )
