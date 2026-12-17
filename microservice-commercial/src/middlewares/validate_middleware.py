from functools import wraps
from fastapi import HTTPException
from pydantic import BaseModel, ValidationError


def validate(dto_class: type[BaseModel]):
    def decorator(func):
        @wraps(func)
        async def wrapper(*args, **kwargs):
            # Buscar el argumento que es un modelo Pydantic
            for i, arg in enumerate(args):
                if isinstance(arg, dict) and i > 0:  # Saltar el primer argumento (self)
                    try:
                        validated = dto_class(**arg)
                        args = list(args)
                        args[i] = validated
                        args = tuple(args)
                    except ValidationError as e:
                        raise HTTPException(status_code=422, detail=str(e))
            return await func(*args, **kwargs)
        return wrapper
    return decorator
