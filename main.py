import io
import zipfile
from typing import Annotated

from fastapi import FastAPI, File, Form, Request, UploadFile
from fastapi.responses import StreamingResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates

from image_processor import resize_image

app = FastAPI()
app.mount("/static", StaticFiles(directory="static"), name="static")
templates = Jinja2Templates(directory="templates")


@app.get("/")
async def index(request: Request):
    return templates.TemplateResponse("index.html", {"request": request})


@app.post("/resize")
async def resize(
    files: Annotated[list[UploadFile], File()],
    mode: Annotated[str, Form()],
    width: Annotated[int | None, Form()] = None,
    height: Annotated[int | None, Form()] = None,
    percentage: Annotated[float | None, Form()] = None,
    output_format: Annotated[str, Form()] = "original",
):
    if mode == "dimensions":
        if not width or width <= 0:
            return StreamingResponse(
                io.BytesIO(b"Width must be a positive integer"),
                status_code=400,
            )
        if not height or height <= 0:
            return StreamingResponse(
                io.BytesIO(b"Height must be a positive integer"),
                status_code=400,
            )
    elif mode == "percentage":
        if not percentage or percentage <= 0:
            return StreamingResponse(
                io.BytesIO(b"Percentage must be a positive number"),
                status_code=400,
            )

    results = []
    for f in files:
        data = await f.read()
        out_bytes, out_name, media = resize_image(
            image_bytes=data,
            original_filename=f.filename or "image.png",
            mode=mode,
            width=width,
            height=height,
            percentage=percentage,
            output_format=output_format,
        )
        results.append((out_bytes, out_name, media))

    if len(results) == 1:
        out_bytes, out_name, media = results[0]
        return StreamingResponse(
            io.BytesIO(out_bytes),
            media_type=media,
            headers={"Content-Disposition": f'attachment; filename="{out_name}"'},
        )

    # multiple files -> ZIP
    zip_buf = io.BytesIO()
    with zipfile.ZipFile(zip_buf, "w", zipfile.ZIP_DEFLATED) as zf:
        for out_bytes, out_name, _ in results:
            zf.writestr(out_name, out_bytes)
    zip_buf.seek(0)

    return StreamingResponse(
        zip_buf,
        media_type="application/zip",
        headers={"Content-Disposition": 'attachment; filename="resized_images.zip"'},
    )
