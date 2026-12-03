import logging
from flask import Flask, jsonify, request
from flask_cors import CORS
from config import Config, current_config
from routes.auth_routes import auth_bp
from routes.catalogue_routes import catalogue_bp
from routes.inventory_routes import inventory_bp
from routes.transactions_routes import transactions_bp
from routes.relationships_routes import relationships_bp
from routes.analytics_routes import analytics_bp
from routes.showcase_routes import showcase_bp

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="[%(asctime)s] %(levelname)s in %(name)s: %(message)s"
)
logger = logging.getLogger("digital_inventory")


def create_app(config_class=current_config) -> Flask:
    """Application factory for the Digital Inventory Flask API."""
    app = Flask(__name__)
    app.config.from_object(config_class)

    # Enable Cross-Origin Resource Sharing (CORS)
    CORS(
        app,
        resources={r"/api/*": {"origins": "*"}},
        supports_credentials=True,
        allow_headers=["Content-Type", "Authorization", "X-Requested-With"],
        methods=["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"]
    )

    # Validate Supabase credentials at startup (log warning if missing)
    missing_config = Config.validate()
    if missing_config:
        logger.warning(
            "Missing environment configurations: %s. "
            "Please configure your .env file with Supabase credentials.",
            ", ".join(missing_config)
        )

    # Register Blueprints
    app.register_blueprint(auth_bp, url_prefix="/api/auth")
    app.register_blueprint(catalogue_bp, url_prefix="/api/catalogue")
    app.register_blueprint(inventory_bp, url_prefix="/api/inventory")
    app.register_blueprint(transactions_bp, url_prefix="/api/transactions")
    app.register_blueprint(relationships_bp, url_prefix="/api/relationships")
    app.register_blueprint(analytics_bp, url_prefix="/api/analytics")
    app.register_blueprint(showcase_bp, url_prefix="/api/showcase")

    # Health Check & Root Endpoints
    @app.route("/", methods=["GET"])
    def root():
        return jsonify({
            "name": "Digital Inventory & Sales Management API",
            "version": "2.0.0",
            "status": "online",
            "endpoints": {
                "auth": "/api/auth",
                "catalogue": "/api/catalogue",
                "inventory": "/api/inventory",
                "transactions": "/api/transactions",
                "relationships": "/api/relationships",
                "analytics": "/api/analytics",
                "showcase": "/api/showcase",
                "health": "/api/health"
            }
        }), 200

    @app.route("/api/health", methods=["GET"])
    def health_check():
        return jsonify({
            "status": "healthy",
            "environment": Config.FLASK_ENV,
            "supabase_configured": bool(Config.SUPABASE_URL and Config.SUPABASE_KEY)
        }), 200

    # Global Error Handlers
    @app.errorhandler(400)
    def bad_request(error):
        message = getattr(error, "description", "Bad Request")
        return jsonify({
            "success": False,
            "status_code": 400,
            "error": message
        }), 400

    @app.errorhandler(401)
    def unauthorized(error):
        message = getattr(error, "description", "Unauthorized access")
        return jsonify({
            "success": False,
            "status_code": 401,
            "error": message
        }), 401

    @app.errorhandler(403)
    def forbidden(error):
        message = getattr(error, "description", "Access forbidden")
        return jsonify({
            "success": False,
            "status_code": 403,
            "error": message
        }), 403

    @app.errorhandler(404)
    def not_found(error):
        return jsonify({
            "success": False,
            "status_code": 404,
            "error": "The requested API endpoint does not exist."
        }), 404

    @app.errorhandler(405)
    def method_not_allowed(error):
        return jsonify({
            "success": False,
            "status_code": 405,
            "error": f"Method {request.method} is not allowed for this endpoint."
        }), 405

    @app.errorhandler(500)
    def internal_server_error(error):
        logger.exception("Internal Server Error: %s", str(error))
        return jsonify({
            "success": False,
            "status_code": 500,
            "error": "An internal server error occurred. Please contact the administrator."
        }), 500

    @app.errorhandler(Exception)
    def unhandled_exception(error):
        logger.exception("Unhandled Exception: %s", str(error))
        return jsonify({
            "success": False,
            "status_code": 500,
            "error": str(error) if Config.DEBUG else "An unexpected error occurred."
        }), 500

    return app


# Application entry point instance
app = create_app()

if __name__ == "__main__":
    port = Config.FLASK_PORT
    logger.info("Starting Flask backend on port %s (env: %s)...", port, Config.FLASK_ENV)
    app.run(host="0.0.0.0", port=port, debug=Config.DEBUG)
