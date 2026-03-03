"""
Push Notification Service

Sends push notifications to mobile devices via the Expo Push API.
Expo Push API is free and handles iOS APNs + Android FCM routing.
"""

import logging
import requests
from datetime import datetime
from typing import List, Optional, Dict

logger = logging.getLogger(__name__)

EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send'


class PushService:
    """Service for sending push notifications via Expo Push API."""

    @classmethod
    def send_to_user(cls, user_id: int, title: str, body: str,
                     data: Optional[Dict] = None, badge: int = 1) -> dict:
        """
        Send a push notification to all devices registered to a user.

        Args:
            user_id: The user ID to send to
            title: Notification title
            body: Notification body text
            data: Optional data payload
            badge: iOS badge count

        Returns:
            dict with success status and details
        """
        from app.models.push_token import PushToken

        tokens = PushToken.query.filter_by(user_id=user_id).all()
        if not tokens:
            return {'success': False, 'message': 'No push tokens registered', 'sent': 0}

        expo_tokens = [t.token for t in tokens]
        return cls.send_batch(expo_tokens, title, body, data, badge)

    @classmethod
    def send_to_admins(cls, title: str, body: str,
                       data: Optional[Dict] = None) -> dict:
        """Send push notification to all admin users' devices."""
        from app.models import User
        from app.models.push_token import PushToken

        admin_ids = [u.id for u in User.query.filter_by(role='admin', is_active=True).all()]
        if not admin_ids:
            return {'success': False, 'message': 'No admin users', 'sent': 0}

        tokens = PushToken.query.filter(PushToken.user_id.in_(admin_ids)).all()
        if not tokens:
            return {'success': False, 'message': 'No push tokens for admins', 'sent': 0}

        expo_tokens = [t.token for t in tokens]
        return cls.send_batch(expo_tokens, title, body, data)

    @classmethod
    def send_batch(cls, tokens: List[str], title: str, body: str,
                   data: Optional[Dict] = None, badge: int = 1) -> dict:
        """
        Send push notifications to multiple Expo push tokens.

        Uses Expo's Push API which handles both iOS APNs and Android FCM.
        """
        if not tokens:
            return {'success': False, 'message': 'No tokens provided', 'sent': 0}

        messages = []
        for token in tokens:
            msg = {
                'to': token,
                'title': title,
                'body': body,
                'sound': 'default',
                'badge': badge,
                'channelId': 'serverkit-alerts',
            }
            if data:
                msg['data'] = data
            messages.append(msg)

        try:
            response = requests.post(
                EXPO_PUSH_URL,
                json=messages,
                headers={
                    'Accept': 'application/json',
                    'Content-Type': 'application/json',
                },
                timeout=15,
            )

            if response.status_code == 200:
                result = response.json()
                tickets = result.get('data', [])

                # Track successful/failed sends
                success_count = sum(1 for t in tickets if t.get('status') == 'ok')
                error_count = len(tickets) - success_count

                # Update last_used_at for successful tokens
                cls._update_last_used(tokens)

                return {
                    'success': True,
                    'sent': success_count,
                    'errors': error_count,
                    'total': len(tokens),
                }
            else:
                logger.error(f'Expo Push API error: {response.status_code} - {response.text}')
                return {
                    'success': False,
                    'message': f'Expo API returned {response.status_code}',
                    'sent': 0,
                }

        except requests.exceptions.Timeout:
            logger.error('Expo Push API request timed out')
            return {'success': False, 'message': 'Request timed out', 'sent': 0}
        except requests.exceptions.ConnectionError:
            logger.error('Cannot connect to Expo Push API')
            return {'success': False, 'message': 'Connection error', 'sent': 0}
        except Exception as e:
            logger.error(f'Push notification error: {str(e)}')
            return {'success': False, 'message': str(e), 'sent': 0}

    @classmethod
    def _update_last_used(cls, tokens: List[str]):
        """Update last_used_at for the given tokens."""
        try:
            from app.models.push_token import PushToken
            from app import db

            PushToken.query.filter(PushToken.token.in_(tokens)).update(
                {'last_used_at': datetime.utcnow()},
                synchronize_session=False,
            )
            db.session.commit()
        except Exception as e:
            logger.error(f'Failed to update push token timestamps: {e}')

    @classmethod
    def send_monitoring_alert(cls, alert_type: str, message: str,
                              severity: str = 'warning', value: float = 0):
        """
        Send a monitoring alert as a push notification to all admins.

        Called by the monitoring service when thresholds are exceeded.
        """
        emoji = {
            'critical': '🔴',
            'warning': '🟡',
            'info': 'ℹ️',
        }.get(severity, '⚠️')

        title = f'{emoji} ServerKit Alert'
        body = message

        data = {
            'type': 'monitoring_alert',
            'alert_type': alert_type,
            'severity': severity,
            'value': value,
        }

        return cls.send_to_admins(title, body, data)

    @classmethod
    def send_backup_notification(cls, user_id: int, backup_name: str,
                                  success: bool = True):
        """Send a push notification about backup completion."""
        if success:
            title = '✅ Backup Complete'
            body = f'Backup "{backup_name}" completed successfully'
        else:
            title = '❌ Backup Failed'
            body = f'Backup "{backup_name}" failed'

        data = {
            'type': 'backup',
            'backup_name': backup_name,
            'success': success,
        }

        return cls.send_to_user(user_id, title, body, data)
