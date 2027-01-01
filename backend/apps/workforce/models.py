import uuid

from django.db import models

from apps.catalog.models import ServiceOffering


class WorkerSkill(models.Model):
    name = models.CharField(max_length=80, unique=True)
    is_public = models.BooleanField(default=True)

    class Meta:
        ordering = ("name",)

    def __str__(self) -> str:
        return self.name


class WorkerProfile(models.Model):
    class RentalPeriodUnit(models.TextChoices):
        HOURLY = "hourly", "Hourly"
        DAILY = "daily", "Daily"
        WEEKLY = "weekly", "Weekly"
        MONTHLY = "monthly", "Monthly"
        YEARLY = "yearly", "Yearly"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    public_reference = models.SlugField(max_length=40, unique=True)
    public_name = models.CharField(max_length=120)
    nationality = models.CharField(max_length=80)
    occupation = models.CharField(max_length=80, blank=True)
    languages = models.JSONField(default=list, blank=True)
    experience_years = models.PositiveSmallIntegerField(default=0)
    biography = models.CharField(max_length=800, blank=True)
    portrait_url = models.URLField(max_length=600, blank=True)
    skills = models.ManyToManyField(WorkerSkill, blank=True, related_name="workers")
    services = models.ManyToManyField(ServiceOffering, blank=True, related_name="workers")
    rental_period_units = models.JSONField(default=list, blank=True)
    # Per-worker, per-service display rates. These are configurable demo quotes,
    # not payment or contract facts.
    rental_rates = models.JSONField(default=dict, blank=True)
    is_published = models.BooleanField(default=False, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ("-experience_years", "public_name", "id")

    def __str__(self) -> str:
        return f"{self.public_reference}: {self.public_name}"
