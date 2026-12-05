import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from app.api.router import router
from app.api.public import router as public_router
from app.api.reports import router as reports_router
from app.services.case_service import case_service

@asynccontextmanager
async def lifespan(app: FastAPI):
    print("TrueNet - Initializing Investigation Server")
    case_service.bootstrap_system()
    yield
    print("[TrueNet] Backend shutdown complete.")

app = FastAPI(
    title="TrueNet",
    description="Misinformation detection and investigative intelligence platform.",
    version="1.0.0",
    lifespan=lifespan
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router)
app.include_router(public_router)
app.include_router(reports_router)

@app.get("/")
def root_status():
    return {"platform": "TrueNet", "status": "OPERATIONAL", "docs_url": "/docs"}
