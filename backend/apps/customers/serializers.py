from rest_framework import serializers

from .models import CustomerProfile


class StaffCustomerSerializer(serializers.ModelSerializer):
    email = serializers.EmailField(source="user.email", read_only=True)

    class Meta:
        model = CustomerProfile
        fields = ("id", "full_name", "email", "phone")
        read_only_fields = fields
