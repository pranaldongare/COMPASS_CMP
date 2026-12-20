"""Object storage against a real MinIO server.

Skipped unless one is named:

    TEST_MINIO_URL=http://127.0.0.1:9000 TEST_MINIO_ACCESS_KEY=… \
    TEST_MINIO_SECRET_KEY=… TEST_MINIO_BUCKET=cmp-uploads \
    pytest tests/integration/test_object_storage_minio.py

The bucket must exist. Every object a test writes is removed again.
"""

from __future__ import annotations

import os

import pytest

from cmp.core import after_commit
from cmp.core.errors import NotFound
from cmp.core.security import file_hash, new_token
from cmp.infrastructure.storage.object_store import ObjectStorage

URL = os.environ.get("TEST_MINIO_URL", "")

pytestmark = pytest.mark.skipif(not URL, reason="TEST_MINIO_URL is not set")


@pytest.fixture
def store() -> ObjectStorage:
    return ObjectStorage(
        os.environ.get("TEST_MINIO_BUCKET", "cmp-uploads"),
        prefix=f"test-{new_token(6)}",
        endpoint_url=URL,
        access_key=os.environ.get("TEST_MINIO_ACCESS_KEY", ""),
        secret_key=os.environ.get("TEST_MINIO_SECRET_KEY", ""),
        timeout_s=5,
    )


def test_ready_save_read_delete(store: ObjectStorage) -> None:
    assert store.healthcheck() == (True, None)
    payload = b"%PDF-1.4 " + os.urandom(64 * 1024)
    with after_commit.unit_of_work():
        ref = store.save(payload, subdir="approvals", suggested_name="proof.pdf")
    assert ref.startswith("approvals/") and ref.endswith(".pdf")
    assert file_hash(store.read(ref)) == file_hash(payload)
    assert store.delete(ref) is True
    assert store.delete(ref) is False
    with pytest.raises(NotFound):
        store.read(ref)


def test_a_rolled_back_write_leaves_no_object(store: ObjectStorage) -> None:
    with pytest.raises(RuntimeError), after_commit.unit_of_work():
        ref = store.save(b"never committed", subdir="rights", suggested_name="r.zip")
        raise RuntimeError("the row naming it was not written")
    with pytest.raises(NotFound):
        store.read(ref)


def test_a_bucket_that_is_not_there_is_not_ready() -> None:
    missing = ObjectStorage(
        f"no-such-bucket-{new_token(6).lower()}",
        endpoint_url=URL,
        access_key=os.environ.get("TEST_MINIO_ACCESS_KEY", ""),
        secret_key=os.environ.get("TEST_MINIO_SECRET_KEY", ""),
        timeout_s=5,
    )
    ok, detail = missing.healthcheck()
    assert not ok and detail is not None
