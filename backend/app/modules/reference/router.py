"""Public reference data (no auth required).

The frontend hits these once on app load and caches the response.
"""

from fastapi import APIRouter

from app.modules.reference.data import DATA_VERSION, LEVELS, REGIONS, SUBJECTS

router = APIRouter(prefix="/reference", tags=["reference"])


@router.get("")
async def all_reference() -> dict[str, object]:
    """Everything the frontend needs to populate dropdowns."""
    return {
        "version": DATA_VERSION,
        "levels": LEVELS,
        "subjects": SUBJECTS,
        "regions": REGIONS,
    }


@router.get("/levels")
async def levels() -> dict[str, object]:
    return {"version": DATA_VERSION, "items": LEVELS}


@router.get("/subjects")
async def subjects() -> dict[str, object]:
    return {"version": DATA_VERSION, "items": SUBJECTS}


@router.get("/regions")
async def regions() -> dict[str, object]:
    return {"version": DATA_VERSION, "items": REGIONS}
