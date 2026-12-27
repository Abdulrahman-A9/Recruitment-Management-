from django.contrib.auth import get_user_model
from django.db import transaction

from apps.customers.models import CustomerProfile


@transaction.atomic
def register_customer(*, email: str, password: str, full_name: str, phone: str):
    """Create identity and customer profile as one local transaction."""
    normalized_email = email.strip().casefold()
    user = get_user_model().objects.create_user(
        username=normalized_email,
        email=normalized_email,
        password=password,
        is_active=True,
        is_staff=False,
        is_superuser=False,
    )
    profile = CustomerProfile.objects.create(user=user, full_name=full_name.strip(), phone=phone.strip())
    return user, profile
