from pydantic import BaseModel
from typing import List


class Page(BaseModel):
    data: List
    total: int
    page: int
    limit: int
