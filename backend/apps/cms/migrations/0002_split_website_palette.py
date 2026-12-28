from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("cms", "0001_initial")]

    operations = [
        migrations.AddField(
            model_name="companybranding",
            name="website_primary_color",
            field=models.CharField(default="#704A32", max_length=7),
        ),
        migrations.AddField(
            model_name="companybranding",
            name="website_primary_hover_color",
            field=models.CharField(default="#573723", max_length=7),
        ),
        migrations.AddField(
            model_name="companybranding",
            name="website_page_background",
            field=models.CharField(default="#F8F4EF", max_length=7),
        ),
        migrations.AddField(
            model_name="companybranding",
            name="website_surface_background",
            field=models.CharField(default="#FFFCF8", max_length=7),
        ),
        migrations.AddField(
            model_name="companybranding",
            name="website_surface_alt",
            field=models.CharField(default="#F0E8DF", max_length=7),
        ),
        migrations.AddField(
            model_name="companybranding",
            name="website_text_color",
            field=models.CharField(default="#2D231C", max_length=7),
        ),
        migrations.AddField(
            model_name="companybranding",
            name="website_muted_color",
            field=models.CharField(default="#776A60", max_length=7),
        ),
        migrations.AddField(
            model_name="companybranding",
            name="website_border_color",
            field=models.CharField(default="#E5DCD2", max_length=7),
        ),
        migrations.AddField(
            model_name="companybranding",
            name="website_accent_color",
            field=models.CharField(default="#B07C52", max_length=7),
        ),
        migrations.AddField(
            model_name="companybranding",
            name="website_footer_background",
            field=models.CharField(default="#35251C", max_length=7),
        ),
    ]
