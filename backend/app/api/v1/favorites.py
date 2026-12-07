import uuid

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.deps import get_current_user
from app.core.exceptions import AppError
from app.db.session import get_db
from app.models.favorite import Favorite
from app.models.stop import Stop
from app.models.user import User
from app.schemas.favorite import FavoriteItem
from app.services.eta_service import get_arrivals_for_stop

router = APIRouter(prefix="/favorites", tags=["Favorites"])


@router.get("", response_model=list[FavoriteItem])
async def list_favorites(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[FavoriteItem]:
    """List the authenticated user's favorite stops with next arrival ETA."""
    favs = (
        await db.scalars(
            select(Favorite)
            .where(Favorite.user_id == current_user.id)
            .options(selectinload(Favorite.stop))
            .order_by(Favorite.created_at.desc())
        )
    ).all()

    results: list[FavoriteItem] = []
    for fav in favs:
        lat, lng = fav.stop.location
        arrivals = await get_arrivals_for_stop(db, fav.stop_id)
        results.append(
            FavoriteItem(
                id=fav.id,
                stop_id=fav.stop_id,
                stop_name=fav.stop.name,
                stop_code=fav.stop.code,
                stop_address=fav.stop.address,
                lat=lat,
                lng=lng,
                created_at=fav.created_at,
                next_arrival=arrivals[0] if arrivals else None,
            )
        )
    return results


@router.post("/{stop_id}", response_model=FavoriteItem, status_code=status.HTTP_201_CREATED)
async def add_favorite(
    stop_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> FavoriteItem:
    """Save a stop to the user's favorites (idempotent if already saved)."""
    stop = await db.scalar(select(Stop).where(Stop.id == stop_id))
    if stop is None:
        raise AppError(
            code="STOP_NOT_FOUND",
            message="Bus stop not found.",
            status_code=status.HTTP_404_NOT_FOUND,
        )

    fav = await db.scalar(
        select(Favorite).where(Favorite.user_id == current_user.id, Favorite.stop_id == stop_id)
    )
    if fav is None:
        fav = Favorite(user_id=current_user.id, stop_id=stop_id)
        db.add(fav)
        await db.commit()
        await db.refresh(fav)

    lat, lng = stop.location
    arrivals = await get_arrivals_for_stop(db, stop_id)
    return FavoriteItem(
        id=fav.id,
        stop_id=stop.id,
        stop_name=stop.name,
        stop_code=stop.code,
        stop_address=stop.address,
        lat=lat,
        lng=lng,
        created_at=fav.created_at,
        next_arrival=arrivals[0] if arrivals else None,
    )


@router.delete("/{stop_id}", status_code=status.HTTP_204_NO_CONTENT)
async def remove_favorite(
    stop_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Response:
    """Remove a stop from the user's favorites."""
    fav = await db.scalar(
        select(Favorite).where(Favorite.user_id == current_user.id, Favorite.stop_id == stop_id)
    )
    if fav is None:
        raise AppError(
            code="FAVORITE_NOT_FOUND",
            message="Stop is not in your favorites.",
            status_code=status.HTTP_404_NOT_FOUND,
        )

    await db.delete(fav)
    await db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
