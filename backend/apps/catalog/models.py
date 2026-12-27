import uuid

from django.db import models


class ServiceOffering(models.Model):
    """Company-published service description, without unapproved price policy."""

    class Kind(models.TextChoices):
        RECRUITMENT = "recruitment", "Recruitment"
        RENTAL = "rental", "Rental"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    slug = models.SlugField(max_length=120, unique=True)
    name = models.CharField(max_length=160)
    summary = models.CharField(max_length=400, blank=True)
    description = models.TextField(blank=True)
    kind = models.CharField(max_length=24, choices=Kind.choices)
    image_url = models.URLField(max_length=600, blank=True)
    is_published = models.BooleanField(default=False, db_index=True)
    display_order = models.PositiveSmallIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ("display_order", "name", "id")

    def __str__(self) -> str:
        return self.name
