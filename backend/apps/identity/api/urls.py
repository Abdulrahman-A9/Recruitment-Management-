from django.urls import path

from .views import CurrentAccountView, CsrfTokenView, LoginView, LogoutView, RegisterCustomerView

urlpatterns = [
    path("csrf", CsrfTokenView.as_view(), name="identity-csrf"),
    path("register", RegisterCustomerView.as_view(), name="identity-register"),
    path("login", LoginView.as_view(), name="identity-login"),
    path("logout", LogoutView.as_view(), name="identity-logout"),
    path("me", CurrentAccountView.as_view(), name="identity-current-account"),
]
