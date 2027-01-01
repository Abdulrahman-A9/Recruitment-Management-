"""Runtime settings for the recruitment platform backend."""

from pathlib import Path

import environ
from django.core.exceptions import ImproperlyConfigured

BASE_DIR = Path(__file__).resolve().parent.parent
PROJECT_ROOT = BASE_DIR.parent
env = environ.Env(
    APP_ENV=(str, "development"),
    DJANGO_DEBUG=(bool, False),
    DJANGO_ALLOWED_HOSTS=(list, []),
    CORS_ALLOWED_ORIGINS=(list, []),
    CSRF_TRUSTED_ORIGINS=(list, []),
    STAFF_TICKET_ATTACHMENTS_ENABLED=(bool, False),
    PAYMENT_SANDBOX_CREDENTIAL_ENCRYPTION_KEY=(str, ""),
)
environ.Env.read_env(BASE_DIR / ".env")

APP_ENV = env("APP_ENV")
DEBUG = env("DJANGO_DEBUG")
SECRET_KEY = env("DJANGO_SECRET_KEY", default="")
if not SECRET_KEY or (not DEBUG and SECRET_KEY.startswith("replace-")):
    raise ImproperlyConfigured("DJANGO_SECRET_KEY must be set to a private random value.")

ALLOWED_HOSTS = env("DJANGO_ALLOWED_HOSTS")
if DEBUG:
    ALLOWED_HOSTS = list(dict.fromkeys([*ALLOWED_HOSTS, "127.0.0.1", "localhost"]))
if not ALLOWED_HOSTS:
    raise ImproperlyConfigured("DJANGO_ALLOWED_HOSTS must contain the backend host.")

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "corsheaders",
    "rest_framework",
    "drf_spectacular",
    "apps.catalog.apps.CatalogConfig",
    "apps.identity.apps.IdentityConfig",
    "apps.cms.apps.CmsConfig",
    "apps.customers.apps.CustomersConfig",
    "apps.workforce.apps.WorkforceConfig",
    "apps.recruitment.apps.RecruitmentConfig",
    "apps.rentals.apps.RentalsConfig",
    "apps.support.apps.SupportConfig",
    "apps.integrations.apps.IntegrationsConfig",
    "apps.reporting.apps.ReportingConfig",
    "apps.systems.apps.SystemsConfig",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "config.middleware.PlatformMaintenanceMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"
TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    }
]
WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"

DATABASE_ROLE = env("DATABASE_ROLE", default="runtime")
if DATABASE_ROLE == "migration":
    DATABASE_URL = env("MIGRATION_DATABASE_URL", default="")
elif DATABASE_ROLE == "runtime":
    DATABASE_URL = env("DATABASE_URL", default="")
else:
    raise ImproperlyConfigured("DATABASE_ROLE must be either runtime or migration.")
if not DATABASE_URL:
    raise ImproperlyConfigured("The selected database role requires its matching private connection URL.")
DATABASES = {
    "default": env.db_url_config(DATABASE_URL),
}
DATABASES["default"]["CONN_MAX_AGE"] = 0
DATABASES["default"].setdefault("OPTIONS", {})
if DATABASES["default"]["ENGINE"] != "django.db.backends.sqlite3":
    DATABASES["default"]["OPTIONS"].setdefault("connect_timeout", 5)
DATABASES["default"]["DISABLE_SERVER_SIDE_CURSORS"] = True
if APP_ENV != "development":
    DATABASES["default"]["OPTIONS"].setdefault("sslmode", "require")

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

LANGUAGE_CODE = "ar"
TIME_ZONE = "Asia/Riyadh"
USE_I18N = True
USE_TZ = True

STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

CORS_ALLOWED_ORIGINS = env("CORS_ALLOWED_ORIGINS")
CSRF_TRUSTED_ORIGINS = env("CSRF_TRUSTED_ORIGINS")
CORS_ALLOW_CREDENTIALS = True

REST_FRAMEWORK = {
    "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.AllowAny"],
    "DEFAULT_AUTHENTICATION_CLASSES": ["rest_framework.authentication.SessionAuthentication"],
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
    "DEFAULT_PAGINATION_CLASS": "rest_framework.pagination.PageNumberPagination",
    "PAGE_SIZE": 24,
    "DEFAULT_THROTTLE_CLASSES": ["rest_framework.throttling.AnonRateThrottle"],
    "DEFAULT_THROTTLE_RATES": {
        "anon": "120/minute",
        "auth": "10/minute",
        "maintenance_status": "600/minute",
        "integration_activity": "30/hour",
        "payment_sandbox_credentials": "10/hour",
    },
}

SPECTACULAR_SETTINGS = {
    "TITLE": "Recruitment Management Platform API",
    "DESCRIPTION": "Versioned API for the single-company web deployment.",
    "VERSION": "0.1.0",
    "SERVE_INCLUDE_SCHEMA": False,
    "ENUM_NAME_OVERRIDES": {
        "ServiceKindEnum": "apps.catalog.models.ServiceOffering.Kind",
        "RequestStatusEnum": "apps.recruitment.models.RecruitmentRequest.Status",
        "PeriodUnitEnum": "apps.workforce.models.WorkerProfile.RentalPeriodUnit",
        "StaffTicketStatusEnum": "apps.support.models.StaffTicket.Status",
        "IntegrationActivityActionEnum": "apps.integrations.models.IntegrationActivity.Action",
        "IntegrationProviderEnum": "apps.integrations.models.IntegrationActivity.Provider",
        "MaintenanceModeEnum": "apps.systems.models.MaintenanceControl.Mode",
    },
}

# Ticket attachments are off by default. The demo deployment enables them only
# after the owner-approved, participant-only development policy is configured.
STAFF_TICKET_ATTACHMENTS_ENABLED = env("STAFF_TICKET_ATTACHMENTS_ENABLED")
STAFF_TICKET_ATTACHMENT_MAX_BYTES = 5 * 1024 * 1024
STAFF_TICKET_ATTACHMENT_ALLOWED_TYPES = ("application/pdf", "image/png", "image/jpeg")
PAYMENT_SANDBOX_CREDENTIAL_ENCRYPTION_KEY = env("PAYMENT_SANDBOX_CREDENTIAL_ENCRYPTION_KEY")

SECURE_CONTENT_TYPE_NOSNIFF = True
X_FRAME_OPTIONS = "DENY"
SESSION_COOKIE_HTTPONLY = True
CSRF_COOKIE_HTTPONLY = True
CSRF_FAILURE_VIEW = "apps.common.health.csrf_failure"
if not DEBUG:
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
    SECURE_SSL_REDIRECT = True
    SECURE_HSTS_SECONDS = 31536000
    SECURE_HSTS_INCLUDE_SUBDOMAINS = True
    SECURE_HSTS_PRELOAD = True
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
    SESSION_COOKIE_SAMESITE = "None"
    CSRF_COOKIE_SAMESITE = "None"
