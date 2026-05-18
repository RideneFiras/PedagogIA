from pydantic import BaseModel


class BookmarkToggleResponse(BaseModel):
    """Response shape for `POST /posts/{post_id}/bookmark`.

    Single boolean — `true` when the post is now bookmarked by the caller,
    `false` when the toggle removed an existing bookmark. The frontend uses
    this to reconcile its optimistic flip; counts are intentionally absent
    because bookmarks are private (no public "X people saved this" surface
    in v1, per the silent-Facebook-save posture in NEXT_STEPS §1.5.H).
    """

    bookmarked: bool
