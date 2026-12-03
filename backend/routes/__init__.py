from .auth_routes import auth_bp
from .catalogue_routes import catalogue_bp
from .inventory_routes import inventory_bp
from .transactions_routes import transactions_bp
from .relationships_routes import relationships_bp
from .analytics_routes import analytics_bp
from .showcase_routes import showcase_bp

__all__ = [
    "auth_bp",
    "catalogue_bp",
    "inventory_bp",
    "transactions_bp",
    "relationships_bp",
    "analytics_bp",
    "showcase_bp",
]
