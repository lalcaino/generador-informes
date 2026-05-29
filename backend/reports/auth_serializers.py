from rest_framework import serializers
from django.contrib.auth import authenticate
from django.contrib.auth.models import User
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    username_field = 'username'

    def validate(self, attrs):
        credentials = {
            'username': '',
            'password': attrs.get('password'),
        }

        user_input = attrs.get('username')

        # Try to find user by username first
        user = User.objects.filter(username=user_input).first()

        # If not found by username, try by email
        if not user:
            user = User.objects.filter(email=user_input).first()

        if user:
            credentials['username'] = user.username
        else:
            # Let authenticate fail with original input
            credentials['username'] = user_input

        user = authenticate(**credentials)

        if user is None or not user.is_active:
            raise serializers.ValidationError(
                'No active account found with the given credentials',
                code='authorization',
            )

        refresh = self.get_token(user)

        data = {
            'refresh': str(refresh),
            'access': str(refresh.access_token),
            'user': {
                'id': user.id,
                'username': user.username,
                'email': user.email,
                'first_name': user.first_name,
                'last_name': user.last_name,
                'is_staff': user.is_staff,
            }
        }

        return data
