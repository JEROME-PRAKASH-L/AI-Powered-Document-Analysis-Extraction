from __future__ import annotations

import hashlib
from dataclasses import dataclass
from pathlib import Path
from uuid import uuid4

from fastapi import UploadFile


@dataclass(slots=True)
class StoredFile:
    original_name: str
    stored_name: str
    extension: str
    content_type: str | None
    file_size: int
    checksum: str
    path: Path


class FileStorageService:
    def __init__(self, upload_dir: Path, max_file_size_mb: int, allowed_extensions: set[str]) -> None:
        self.upload_dir = upload_dir
        self.max_file_size_bytes = max_file_size_mb * 1024 * 1024
        self.allowed_extensions = allowed_extensions
        self.upload_dir.mkdir(parents=True, exist_ok=True)

    async def save_upload(self, upload: UploadFile) -> StoredFile:
        original_name = upload.filename or "document"
        extension = Path(original_name).suffix.lower()
        if extension not in self.allowed_extensions:
            allowed = ", ".join(sorted(self.allowed_extensions))
            raise ValueError(f"Unsupported file type '{extension}'. Allowed types: {allowed}.")

        stored_name = f"{uuid4().hex}{extension}"
        destination = self.upload_dir / stored_name
        checksum = hashlib.sha256()
        size = 0

        try:
            with destination.open("wb") as target:
                while True:
                    chunk = await upload.read(1024 * 1024)
                    if not chunk:
                        break
                    size += len(chunk)
                    if size > self.max_file_size_bytes:
                        raise ValueError(
                            f"File exceeds the {self.max_file_size_bytes // (1024 * 1024)} MB upload limit."
                        )
                    checksum.update(chunk)
                    target.write(chunk)
        except Exception:
            if destination.exists():
                destination.unlink(missing_ok=True)
            raise
        finally:
            await upload.close()

        return StoredFile(
            original_name=original_name,
            stored_name=stored_name,
            extension=extension,
            content_type=upload.content_type,
            file_size=size,
            checksum=checksum.hexdigest(),
            path=destination,
        )

