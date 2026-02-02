import io
from PIL import Image

FORMAT_MAP = {
    "png": ("PNG", ".png", "image/png"),
    "jpeg": ("JPEG", ".jpg", "image/jpeg"),
    "webp": ("WEBP", ".webp", "image/webp"),
}

# Formats that don't have broad web support; default them to PNG on output
FALLBACK_TO_PNG = {"GIF", "BMP", "TIFF", "ICO"}


def resize_image(
    image_bytes: bytes,
    original_filename: str,
    mode: str,
    width: int | None = None,
    height: int | None = None,
    percentage: float | None = None,
    output_format: str = "original",
) -> tuple[bytes, str, str]:
    """Resize an image and optionally convert its format.

    Returns (processed_bytes, output_extension, media_type).
    """
    img = Image.open(io.BytesIO(image_bytes))
    orig_format = img.format or "PNG"

    # --- compute new size ---
    if mode == "percentage":
        scale = (percentage or 100) / 100
        new_width = max(1, round(img.width * scale))
        new_height = max(1, round(img.height * scale))
    else:
        new_width = width or img.width
        new_height = height or img.height

    img = img.resize((new_width, new_height), Image.LANCZOS)

    # --- determine output format ---
    if output_format == "original":
        if orig_format.upper() in FALLBACK_TO_PNG:
            save_fmt, ext, media = FORMAT_MAP["png"]
        else:
            key = orig_format.lower()
            if key in FORMAT_MAP:
                save_fmt, ext, media = FORMAT_MAP[key]
            else:
                save_fmt, ext, media = FORMAT_MAP["png"]
    else:
        save_fmt, ext, media = FORMAT_MAP[output_format]

    # --- handle RGBA -> RGB for JPEG ---
    if save_fmt == "JPEG" and img.mode in ("RGBA", "P"):
        background = Image.new("RGB", img.size, (255, 255, 255))
        if img.mode == "P":
            img = img.convert("RGBA")
        background.paste(img, mask=img.split()[3])
        img = background

    buf = io.BytesIO()
    img.save(buf, format=save_fmt, quality=90)
    buf.seek(0)

    stem = original_filename.rsplit(".", 1)[0] if "." in original_filename else original_filename
    out_filename = f"{stem}{ext}"

    return buf.getvalue(), out_filename, media
