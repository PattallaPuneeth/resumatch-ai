"""The worker re-checks the downloaded file against the checksum the backend recorded at /complete."""

from __future__ import annotations

import hashlib
from unittest.mock import patch

import pytest

from ml.pipelines.intake.exceptions import FileChangedError
from ml.worker import _verify_download


def _file(tmp_path, data: bytes):
    p = tmp_path / "r.pdf"
    p.write_bytes(data)
    return str(p)


def test_same_file_passes(tmp_path):
    data = b"%PDF-1.7 hello"
    with patch("ml.worker.get_resume_integrity", return_value=(hashlib.sha256(data).hexdigest(), len(data))):
        _verify_download("r1", _file(tmp_path, data))


def test_swapped_file_is_rejected(tmp_path):
    data = b"%PDF-1.7 hello"
    with patch("ml.worker.get_resume_integrity", return_value=(hashlib.sha256(data).hexdigest(), len(data))):
        with pytest.raises(FileChangedError):
            _verify_download("r1", _file(tmp_path, b"%PDF-1.7 evil!!"))


def test_wrong_size_is_rejected_even_if_hash_text_matches_case(tmp_path):
    data = b"abc"
    with patch("ml.worker.get_resume_integrity", return_value=(hashlib.sha256(data).hexdigest().upper(), 99)):
        with pytest.raises(FileChangedError):
            _verify_download("r1", _file(tmp_path, data))


def test_missing_record_or_db_error_skips_the_check(tmp_path):
    p = _file(tmp_path, b"x")
    with patch("ml.worker.get_resume_integrity", return_value=(None, None)):
        _verify_download("r1", p)
    with patch("ml.worker.get_resume_integrity", side_effect=RuntimeError("db down")):
        _verify_download("r1", p)
