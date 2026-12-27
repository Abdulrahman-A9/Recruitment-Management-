import re

from rest_framework import serializers


class StrictOffsetDateTimeField(serializers.DateTimeField):
    default_error_messages = {**serializers.DateTimeField.default_error_messages, "offset_required": "An explicit UTC offset is required."}

    def to_internal_value(self, value):
        if not isinstance(value, str) or not re.search(r"(?:Z|[+-]\d{2}:\d{2})$", value):
            self.fail("offset_required")
        return super().to_internal_value(value)
