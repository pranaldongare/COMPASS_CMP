"""Object storage (MinIO / S3), against botocore's Stubber: no server needed.

The same promises as the local backend: relative references, names the
client does not choose, `NotFound` for a missing object, no object left
behind by a rolled-back write. A live MinIO run is in
`tests/integration/test_object_storage_minio.py`.
"""

from __future__ import annotations

from typing import Any

import botocore.session
import pytest
from botocore.stub import ANY, Stubber
from pydantic import SecretStr, ValidationError

from cmp.core.config import Settings
from cmp.core.errors import NotFound, ServiceUnavailable, ValidationFailed
from cmp.infrastructure.storage.object_store import ObjectStorage

BUCKET = "cmp-uploads"


@pytest.fixture
def s3() -> Any:
    return botocore.session.get_session().create_client(
        "s3",
        region_name="us-east-1",
        endpoint_url="https://minio.test:9000",
        aws_access_key_id="test",
        aws_secret_access_key="test",
    )


def _store(client: Any, prefix: str = "") -> ObjectStorage:
    return ObjectStorage(BUCKET, prefix=prefix, client=client)


def test_a_save_returns_a_relative_reference_and_writes_under_the_prefix(s3: Any) -> None:
    with Stubber(s3) as stub:
        stub.add_response(
            "put_object",
            {},
            {
                "Bucket": BUCKET,
                "Key": ANY,
                "Body": b"%PDF-1.4 proof",
                "ContentType": "application/octet-stream",
                "Metadata": ANY,
            },
        )
        ref = _store(s3, prefix="/sparc/").save(
            b"%PDF-1.4 proof", subdir="Approvals", suggested_name="../../etc/passwd.pdf"
        )
        stub.assert_no_pending_responses()
    assert ref.startswith("approvals/") and ref.endswith(".pdf")
    assert ".." not in ref and "passwd" not in ref


def test_the_key_is_the_prefix_and_the_reference(s3: Any) -> None:
    store = _store(s3, prefix="sparc")
    with Stubber(s3) as stub:
        stub.add_response(
            "get_object",
            {"Body": _Body(b"data")},
            {"Bucket": BUCKET, "Key": "sparc/approvals/abc-def.pdf"},
        )
        assert store.read("approvals/abc-def.pdf") == b"data"


def test_a_missing_object_is_not_found_never_empty_bytes(s3: Any) -> None:
    with Stubber(s3) as stub:
        stub.add_client_error("get_object", service_error_code="NoSuchKey", http_status_code=404)
        with pytest.raises(NotFound):
            _store(s3).read("approvals/abc-def.pdf")


@pytest.mark.parametrize(
    "reference", ["../secrets.txt", "approvals/../../x", "/etc/passwd", "a/b/c.pdf", ""]
)
def test_a_reference_that_climbs_is_never_asked_for(s3: Any, reference: str) -> None:
    with Stubber(s3):  # no response queued: any call would fail the test
        with pytest.raises(NotFound):
            _store(s3).read(reference)
        assert _store(s3).delete(reference) is False


def test_delete_says_whether_it_was_there(s3: Any) -> None:
    store = _store(s3)
    with Stubber(s3) as stub:
        stub.add_client_error("head_object", service_error_code="404", http_status_code=404)
        assert store.delete("approvals/abc-def.pdf") is False
        stub.add_response("head_object", {}, {"Bucket": BUCKET, "Key": "approvals/abc-def.pdf"})
        stub.add_response("delete_object", {}, {"Bucket": BUCKET, "Key": "approvals/abc-def.pdf"})
        assert store.delete("approvals/abc-def.pdf") is True


def test_storage_that_cannot_be_reached_is_unavailable_not_a_crash(s3: Any) -> None:
    with Stubber(s3) as stub:
        stub.add_client_error("get_object", service_error_code="AccessDenied", http_status_code=403)
        with pytest.raises(ServiceUnavailable):
            _store(s3).read("approvals/abc-def.pdf")


def test_an_empty_upload_is_refused_before_any_call(s3: Any) -> None:
    with Stubber(s3), pytest.raises(ValidationFailed):
        _store(s3).save(b"", subdir="approvals", suggested_name="x.pdf")


def test_healthcheck_names_neither_endpoint_nor_bucket(s3: Any) -> None:
    store = _store(s3)
    with Stubber(s3) as stub:
        stub.add_response("head_bucket", {}, {"Bucket": BUCKET})
        assert store.healthcheck() == (True, None)
        stub.add_client_error("head_bucket", service_error_code="403", http_status_code=403)
        ok, detail = store.healthcheck()
    assert not ok and detail == "storage refused the credentials"
    assert BUCKET not in (detail or "") and "minio" not in (detail or "")


def test_a_rolled_back_write_leaves_no_object(s3: Any) -> None:
    from cmp.core import after_commit

    store = _store(s3)
    with Stubber(s3) as stub:
        stub.add_response("put_object", {})
        stub.add_response("delete_object", {})
        with pytest.raises(RuntimeError), after_commit.unit_of_work():
            store.save(b"payload", subdir="approvals", suggested_name="p.pdf")
            raise RuntimeError("the transaction rolls back")
        stub.assert_no_pending_responses()


class TestSettings:
    def test_keys_go_together(self) -> None:
        with pytest.raises(ValidationError, match="STORAGE_ACCESS_KEY"):
            Settings(storage_backend="object", storage_bucket=BUCKET, storage_access_key="k")

    def test_production_needs_https_to_minio(self) -> None:
        with pytest.raises(ValidationError, match="https"):
            Settings(
                storage_backend="object",
                storage_bucket=BUCKET,
                storage_endpoint_url="http://minio.internal:9000",
                environment="production",
                secret_key=SecretStr("a-real-secret-key-of-at-least-thirty-two-bytes"),
            )

    def test_a_complete_minio_configuration_loads(self) -> None:
        s = Settings(
            storage_backend="object",
            storage_bucket=BUCKET,
            storage_endpoint_url="http://127.0.0.1:9000",
            storage_access_key="k",
            storage_secret_key=SecretStr("s"),
        )
        assert s.storage_backend == "object"


class _Body:
    def __init__(self, data: bytes) -> None:
        self._data = data

    def read(self) -> bytes:
        return self._data

    def __enter__(self) -> _Body:
        return self

    def __exit__(self, *_: object) -> None:
        return None
