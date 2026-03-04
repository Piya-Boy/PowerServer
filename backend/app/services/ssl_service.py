import os
import subprocess
import json
import logging
import tempfile
from datetime import datetime, timezone
from typing import Dict, List, Optional
from pathlib import Path

from app.utils.system import ServiceControl, run_privileged
from app import paths

logger = logging.getLogger(__name__)


class SSLService:
    """Service for SSL certificate management with Let's Encrypt and custom certs."""

    CERTBOT_BIN = os.environ.get('CERTBOT_BIN', '/usr/bin/certbot')
    CERTS_DIR = '/etc/letsencrypt/live'
    RENEWAL_DIR = '/etc/letsencrypt/renewal'
    CUSTOM_CERTS_DIR = '/etc/ssl/serverkit'
    MONITORING_CONFIG = os.path.join(paths.SERVERKIT_CONFIG_DIR, 'ssl_monitoring.json')

    DEFAULT_MONITORING = {
        'warning_days': 30,
        'critical_days': 7,
        'notifications_enabled': True,
    }

    @classmethod
    def is_certbot_installed(cls) -> bool:
        """Check if certbot is installed."""
        try:
            result = subprocess.run(
                ['which', 'certbot'],
                capture_output=True,
                text=True
            )
            return result.returncode == 0
        except Exception:
            return False

    @classmethod
    def install_certbot(cls) -> Dict:
        """Install certbot if not present."""
        try:
            result = run_privileged(['apt-get', 'update'], timeout=300)
            if result.returncode != 0:
                return {'success': False, 'error': result.stderr}

            result = run_privileged(
                ['apt-get', 'install', '-y', 'certbot', 'python3-certbot-nginx'],
                timeout=300,
            )
            if result.returncode != 0:
                return {'success': False, 'error': result.stderr}

            return {'success': True, 'message': 'Certbot installed successfully'}
        except Exception as e:
            return {'success': False, 'error': str(e)}

    @classmethod
    def obtain_certificate(cls, domains: List[str], email: str,
                           webroot_path: str = None, use_nginx: bool = True,
                           cert_type: str = 'standard',
                           dns_provider: str = None) -> Dict:
        """Obtain a new SSL certificate from Let's Encrypt.

        Args:
            domains: List of domain names.
            email: Email for Let's Encrypt notifications.
            webroot_path: Path for webroot challenge (if not using nginx).
            use_nginx: Use nginx plugin for HTTP-01 challenge.
            cert_type: 'standard', 'wildcard', or 'san'.
            dns_provider: DNS provider for wildcard certs ('cloudflare' or 'route53').
        """
        if not cls.is_certbot_installed():
            install_result = cls.install_certbot()
            if not install_result['success']:
                return install_result

        try:
            # Wildcard certificates require DNS-01 challenge
            if cert_type == 'wildcard':
                return cls._obtain_wildcard_certificate(domains, email, dns_provider)

            # Build certbot command for standard/SAN
            cmd = [cls.CERTBOT_BIN, 'certonly']

            if use_nginx:
                cmd.append('--nginx')
            elif webroot_path:
                cmd.extend(['--webroot', '-w', webroot_path])
            else:
                return {'success': False, 'error': 'Either use_nginx or webroot_path is required'}

            # Add domains
            for domain in domains:
                cmd.extend(['-d', domain])

            # Add email and agree to TOS
            cmd.extend([
                '--email', email,
                '--agree-tos',
                '--non-interactive',
                '--expand'
            ])

            result = run_privileged(cmd, timeout=300)

            if result.returncode == 0:
                primary_domain = domains[0]
                cert_path = f'{cls.CERTS_DIR}/{primary_domain}/fullchain.pem'
                key_path = f'{cls.CERTS_DIR}/{primary_domain}/privkey.pem'

                return {
                    'success': True,
                    'message': 'Certificate obtained successfully',
                    'certificate_path': cert_path,
                    'private_key_path': key_path,
                    'domains': domains,
                    'cert_type': cert_type,
                }
            else:
                return {'success': False, 'error': result.stderr}

        except subprocess.TimeoutExpired:
            return {'success': False, 'error': 'Certificate request timed out'}
        except Exception as e:
            return {'success': False, 'error': str(e)}

    @classmethod
    def _obtain_wildcard_certificate(cls, domains: List[str], email: str,
                                     dns_provider: str = None) -> Dict:
        """Obtain a wildcard certificate using DNS-01 challenge."""
        try:
            cmd = [cls.CERTBOT_BIN, 'certonly']

            # Select DNS plugin
            if dns_provider == 'cloudflare':
                cmd.extend(['--dns-cloudflare',
                            '--dns-cloudflare-credentials',
                            '/etc/letsencrypt/cloudflare.ini'])
            elif dns_provider == 'route53':
                cmd.append('--dns-route53')
            else:
                # Manual DNS mode (user adds TXT records themselves)
                cmd.extend(['--preferred-challenges', 'dns', '--manual'])

            # Add domains
            for domain in domains:
                cmd.extend(['-d', domain])

            cmd.extend([
                '--email', email,
                '--agree-tos',
                '--non-interactive',
                '--expand'
            ])

            result = run_privileged(cmd, timeout=600)

            if result.returncode == 0:
                primary = domains[0].lstrip('*.')
                cert_path = f'{cls.CERTS_DIR}/{primary}/fullchain.pem'
                key_path = f'{cls.CERTS_DIR}/{primary}/privkey.pem'
                return {
                    'success': True,
                    'message': 'Wildcard certificate obtained successfully',
                    'certificate_path': cert_path,
                    'private_key_path': key_path,
                    'domains': domains,
                    'cert_type': 'wildcard',
                }
            else:
                return {'success': False, 'error': result.stderr}

        except subprocess.TimeoutExpired:
            return {'success': False, 'error': 'Wildcard certificate request timed out'}
        except Exception as e:
            return {'success': False, 'error': str(e)}

    @classmethod
    def upload_custom_certificate(cls, domain: str, cert_content: str,
                                  key_content: str) -> Dict:
        """Upload and install a custom SSL certificate.

        Args:
            domain: Domain name for the certificate.
            cert_content: PEM-encoded certificate (fullchain).
            key_content: PEM-encoded private key.
        """
        try:
            # Validate cert content with openssl via temp files
            with tempfile.NamedTemporaryFile(mode='w', suffix='.pem', delete=False) as cf:
                cf.write(cert_content)
                tmp_cert = cf.name
            with tempfile.NamedTemporaryFile(mode='w', suffix='.key', delete=False) as kf:
                kf.write(key_content)
                tmp_key = kf.name

            try:
                # Validate certificate
                cert_check = subprocess.run(
                    ['openssl', 'x509', '-in', tmp_cert, '-noout', '-text'],
                    capture_output=True, text=True, timeout=10
                )
                if cert_check.returncode != 0:
                    return {'success': False, 'error': 'Invalid certificate: ' + cert_check.stderr}

                # Validate private key
                key_check = subprocess.run(
                    ['openssl', 'rsa', '-in', tmp_key, '-check', '-noout'],
                    capture_output=True, text=True, timeout=10
                )
                # Also try EC key if RSA check fails
                if key_check.returncode != 0:
                    key_check = subprocess.run(
                        ['openssl', 'ec', '-in', tmp_key, '-check', '-noout'],
                        capture_output=True, text=True, timeout=10
                    )
                if key_check.returncode != 0:
                    return {'success': False, 'error': 'Invalid private key: ' + key_check.stderr}

                # Verify cert and key match (compare modulus)
                cert_mod = subprocess.run(
                    ['openssl', 'x509', '-in', tmp_cert, '-noout', '-modulus'],
                    capture_output=True, text=True, timeout=10
                )
                key_mod = subprocess.run(
                    ['openssl', 'rsa', '-in', tmp_key, '-noout', '-modulus'],
                    capture_output=True, text=True, timeout=10
                )
                if cert_mod.returncode == 0 and key_mod.returncode == 0:
                    if cert_mod.stdout.strip() != key_mod.stdout.strip():
                        return {'success': False, 'error': 'Certificate and private key do not match'}

                # Install cert to custom dir
                cert_dir = os.path.join(cls.CUSTOM_CERTS_DIR, domain)
                run_privileged(['mkdir', '-p', cert_dir])

                dest_cert = os.path.join(cert_dir, 'fullchain.pem')
                dest_key = os.path.join(cert_dir, 'privkey.pem')

                run_privileged(['cp', tmp_cert, dest_cert])
                run_privileged(['cp', tmp_key, dest_key])
                run_privileged(['chmod', '600', dest_key])
                run_privileged(['chmod', '644', dest_cert])

                return {
                    'success': True,
                    'message': f'Custom certificate installed for {domain}',
                    'certificate_path': dest_cert,
                    'private_key_path': dest_key,
                    'domain': domain,
                    'cert_type': 'custom',
                }
            finally:
                # Clean up temp files
                for f in [tmp_cert, tmp_key]:
                    try:
                        os.unlink(f)
                    except OSError:
                        pass

        except Exception as e:
            return {'success': False, 'error': str(e)}

    @classmethod
    def delete_custom_certificate(cls, domain: str) -> Dict:
        """Delete a custom uploaded certificate."""
        cert_dir = os.path.join(cls.CUSTOM_CERTS_DIR, domain)
        try:
            if not os.path.isdir(cert_dir):
                return {'success': False, 'error': f'No custom certificate found for {domain}'}

            run_privileged(['rm', '-rf', cert_dir])
            return {'success': True, 'message': f'Custom certificate for {domain} deleted'}
        except Exception as e:
            return {'success': False, 'error': str(e)}

    @classmethod
    def renew_certificate(cls, domain: str = None) -> Dict:
        """Renew SSL certificate(s)."""
        try:
            cmd = [cls.CERTBOT_BIN, 'renew', '--non-interactive']

            if domain:
                cmd.extend(['--cert-name', domain])

            result = run_privileged(cmd, timeout=300)

            return {
                'success': result.returncode == 0,
                'message': result.stdout if result.returncode == 0 else result.stderr
            }
        except Exception as e:
            return {'success': False, 'error': str(e)}

    @classmethod
    def revoke_certificate(cls, domain: str) -> Dict:
        """Revoke an SSL certificate."""
        cert_path = f'{cls.CERTS_DIR}/{domain}/fullchain.pem'

        try:
            cmd = [
                cls.CERTBOT_BIN, 'revoke',
                '--cert-path', cert_path,
                '--non-interactive'
            ]

            result = run_privileged(cmd, timeout=120)

            if result.returncode == 0:
                # Also delete the certificate
                delete_cmd = [
                    cls.CERTBOT_BIN, 'delete',
                    '--cert-name', domain,
                    '--non-interactive'
                ]
                run_privileged(delete_cmd)

                return {'success': True, 'message': f'Certificate for {domain} revoked and deleted'}

            return {'success': False, 'error': result.stderr}
        except Exception as e:
            return {'success': False, 'error': str(e)}

    @classmethod
    def list_certificates(cls) -> List[Dict]:
        """List all installed certificates (Let's Encrypt + custom)."""
        certificates = []

        # Let's Encrypt certs
        try:
            result = run_privileged([cls.CERTBOT_BIN, 'certificates'], timeout=60)

            if result.returncode == 0:
                current_cert = None
                for line in result.stdout.split('\n'):
                    line = line.strip()

                    if line.startswith('Certificate Name:'):
                        if current_cert:
                            certificates.append(current_cert)
                        current_cert = {
                            'name': line.split(':', 1)[1].strip(),
                            'cert_type': 'letsencrypt',
                        }

                    elif current_cert:
                        if line.startswith('Domains:'):
                            domains = line.split(':', 1)[1].strip().split()
                            current_cert['domains'] = domains
                            # Detect wildcard
                            if any(d.startswith('*.') for d in domains):
                                current_cert['cert_type'] = 'wildcard'
                            elif len(domains) > 1:
                                current_cert['cert_type'] = 'san'
                        elif line.startswith('Expiry Date:'):
                            expiry_str = line.split(':', 1)[1].strip()
                            try:
                                expiry_part = expiry_str.split(' (')[0]
                                current_cert['expiry'] = expiry_part
                                current_cert['expiry_valid'] = 'VALID' in expiry_str
                            except Exception:
                                current_cert['expiry'] = expiry_str
                        elif line.startswith('Certificate Path:'):
                            current_cert['cert_path'] = line.split(':', 1)[1].strip()
                        elif line.startswith('Private Key Path:'):
                            current_cert['key_path'] = line.split(':', 1)[1].strip()

                if current_cert:
                    certificates.append(current_cert)

        except Exception:
            pass

        # Custom uploaded certs
        try:
            if os.path.isdir(cls.CUSTOM_CERTS_DIR):
                for domain_dir in sorted(os.listdir(cls.CUSTOM_CERTS_DIR)):
                    cert_path = os.path.join(cls.CUSTOM_CERTS_DIR, domain_dir, 'fullchain.pem')
                    if os.path.isfile(cert_path):
                        info = cls._get_cert_info_from_file(cert_path)
                        certificates.append({
                            'name': domain_dir,
                            'domains': info.get('domains', [domain_dir]),
                            'cert_type': 'custom',
                            'expiry': info.get('expiry'),
                            'expiry_valid': info.get('expiry_valid', True),
                            'cert_path': cert_path,
                            'key_path': os.path.join(cls.CUSTOM_CERTS_DIR, domain_dir, 'privkey.pem'),
                        })
        except Exception:
            pass

        return certificates

    @classmethod
    def _get_cert_info_from_file(cls, cert_path: str) -> Dict:
        """Extract basic info from a certificate file using openssl."""
        info = {}
        try:
            result = subprocess.run(
                ['openssl', 'x509', '-in', cert_path, '-noout',
                 '-enddate', '-subject', '-ext', 'subjectAltName'],
                capture_output=True, text=True, timeout=10
            )
            if result.returncode == 0:
                domains = []
                for line in result.stdout.split('\n'):
                    line = line.strip()
                    if line.startswith('notAfter='):
                        expiry_str = line.split('=', 1)[1].strip()
                        info['expiry'] = expiry_str
                        try:
                            expiry_dt = datetime.strptime(
                                expiry_str, '%b %d %H:%M:%S %Y %Z'
                            )
                            info['expiry_valid'] = expiry_dt > datetime.utcnow()
                        except Exception:
                            info['expiry_valid'] = True
                    elif 'DNS:' in line:
                        for part in line.split(','):
                            part = part.strip()
                            if part.startswith('DNS:'):
                                domains.append(part[4:])
                if domains:
                    info['domains'] = domains
        except Exception:
            pass
        return info

    @classmethod
    def get_certificate_info(cls, domain: str) -> Optional[Dict]:
        """Get detailed information about a specific certificate."""
        # Check custom certs first
        custom_path = os.path.join(cls.CUSTOM_CERTS_DIR, domain, 'fullchain.pem')
        cert_path = custom_path if os.path.isfile(custom_path) else f'{cls.CERTS_DIR}/{domain}/fullchain.pem'

        try:
            result = run_privileged(
                ['openssl', 'x509', '-in', cert_path, '-noout',
                 '-subject', '-issuer', '-dates', '-serial'],
            )

            if result.returncode != 0:
                return None

            info = {'domain': domain, 'cert_path': cert_path}
            is_custom = cert_path.startswith(cls.CUSTOM_CERTS_DIR)
            info['cert_type'] = 'custom' if is_custom else 'letsencrypt'

            for line in result.stdout.split('\n'):
                if line.startswith('subject='):
                    info['subject'] = line.split('=', 1)[1].strip()
                elif line.startswith('issuer='):
                    info['issuer'] = line.split('=', 1)[1].strip()
                elif line.startswith('notBefore='):
                    info['valid_from'] = line.split('=', 1)[1].strip()
                elif line.startswith('notAfter='):
                    info['valid_until'] = line.split('=', 1)[1].strip()
                elif line.startswith('serial='):
                    info['serial'] = line.split('=', 1)[1].strip()

            return info

        except Exception:
            return None

    @classmethod
    def check_expiry(cls, domain: str) -> Dict:
        """Check if a certificate is expiring soon."""
        try:
            custom_path = os.path.join(cls.CUSTOM_CERTS_DIR, domain, 'fullchain.pem')
            cert_path = custom_path if os.path.isfile(custom_path) else f'{cls.CERTS_DIR}/{domain}/fullchain.pem'

            # Check expiry with openssl (30 days = 2592000 seconds)
            result = run_privileged(
                ['openssl', 'x509', '-in', cert_path, '-checkend', '2592000'],
            )

            expiring_soon = result.returncode != 0

            # Get actual expiry date
            date_result = run_privileged(
                ['openssl', 'x509', '-in', cert_path, '-noout', '-enddate'],
            )

            expiry_date = None
            days_remaining = None
            if date_result.returncode == 0:
                expiry_date = date_result.stdout.replace('notAfter=', '').strip()
                try:
                    expiry_dt = datetime.strptime(expiry_date, '%b %d %H:%M:%S %Y %Z')
                    days_remaining = (expiry_dt - datetime.utcnow()).days
                except Exception:
                    pass

            return {
                'domain': domain,
                'expiring_soon': expiring_soon,
                'expiry_date': expiry_date,
                'days_remaining': days_remaining,
                'needs_renewal': expiring_soon,
            }

        except Exception as e:
            return {'domain': domain, 'error': str(e)}

    @classmethod
    def get_all_expiry_status(cls) -> List[Dict]:
        """Get expiry status for all certificates with days remaining."""
        certificates = cls.list_certificates()
        results = []
        for cert in certificates:
            expiry_info = cls.check_expiry(cert['name'])
            expiry_info['cert_type'] = cert.get('cert_type', 'letsencrypt')
            expiry_info['domains'] = cert.get('domains', [cert['name']])

            days = expiry_info.get('days_remaining')
            if days is not None:
                config = cls.get_monitoring_config()
                if days <= 0:
                    expiry_info['status'] = 'expired'
                elif days <= config.get('critical_days', 7):
                    expiry_info['status'] = 'critical'
                elif days <= config.get('warning_days', 30):
                    expiry_info['status'] = 'warning'
                else:
                    expiry_info['status'] = 'valid'
            else:
                expiry_info['status'] = 'unknown'

            results.append(expiry_info)
        return results

    @classmethod
    def get_monitoring_config(cls) -> Dict:
        """Get SSL monitoring configuration."""
        try:
            if os.path.isfile(cls.MONITORING_CONFIG):
                with open(cls.MONITORING_CONFIG, 'r') as f:
                    config = json.load(f)
                    merged = {**cls.DEFAULT_MONITORING, **config}
                    return merged
        except Exception:
            pass
        return dict(cls.DEFAULT_MONITORING)

    @classmethod
    def save_monitoring_config(cls, config: Dict) -> Dict:
        """Save SSL monitoring configuration."""
        try:
            os.makedirs(os.path.dirname(cls.MONITORING_CONFIG), exist_ok=True)
            current = cls.get_monitoring_config()
            current.update(config)

            # Validate
            if current.get('warning_days', 30) < 1:
                return {'success': False, 'error': 'Warning days must be >= 1'}
            if current.get('critical_days', 7) < 1:
                return {'success': False, 'error': 'Critical days must be >= 1'}
            if current.get('critical_days', 7) >= current.get('warning_days', 30):
                return {'success': False, 'error': 'Critical days must be less than warning days'}

            with open(cls.MONITORING_CONFIG, 'w') as f:
                json.dump(current, f, indent=2)

            return {'success': True, 'config': current}
        except Exception as e:
            return {'success': False, 'error': str(e)}

    @classmethod
    def check_and_notify_expiring(cls) -> Dict:
        """Check all certificates and send notifications for expiring ones."""
        config = cls.get_monitoring_config()
        if not config.get('notifications_enabled', True):
            return {'success': True, 'message': 'Notifications disabled', 'alerts_sent': 0}

        warning_days = config.get('warning_days', 30)
        critical_days = config.get('critical_days', 7)

        expiry_status = cls.get_all_expiry_status()
        alerts = []

        for cert in expiry_status:
            days = cert.get('days_remaining')
            if days is None:
                continue

            status = cert.get('status', 'valid')
            domain = cert.get('domain', 'unknown')
            domains_str = ', '.join(cert.get('domains', [domain]))

            if status == 'expired':
                alerts.append({
                    'metric': 'SSL Certificate',
                    'value': f'{domain} — EXPIRED',
                    'threshold': '0 days',
                    'severity': 'critical',
                    'message': f'SSL certificate for {domains_str} has expired!',
                })
            elif status == 'critical':
                alerts.append({
                    'metric': 'SSL Certificate',
                    'value': f'{domain} — {days} days remaining',
                    'threshold': f'{critical_days} days',
                    'severity': 'critical',
                    'message': f'SSL certificate for {domains_str} expires in {days} days!',
                })
            elif status == 'warning':
                alerts.append({
                    'metric': 'SSL Certificate',
                    'value': f'{domain} — {days} days remaining',
                    'threshold': f'{warning_days} days',
                    'severity': 'warning',
                    'message': f'SSL certificate for {domains_str} expires in {days} days.',
                })

        if alerts:
            try:
                from app.services.notification_service import NotificationService
                NotificationService.send_all(alerts)
                logger.info(f'SSL expiry alerts sent: {len(alerts)} alert(s)')
            except Exception as e:
                logger.error(f'Failed to send SSL expiry notifications: {e}')
                return {'success': False, 'error': str(e), 'alerts_sent': 0}

        return {
            'success': True,
            'alerts_sent': len(alerts),
            'total_certs': len(expiry_status),
            'message': f'Checked {len(expiry_status)} certificate(s), sent {len(alerts)} alert(s)',
        }

    @classmethod
    def setup_auto_renewal(cls) -> Dict:
        """Set up automatic certificate renewal via cron/systemd timer."""
        try:
            # Check if systemd timer exists
            if ServiceControl.is_enabled('certbot.timer'):
                return {'success': True, 'message': 'Auto-renewal already configured via systemd'}

            # Enable systemd timer
            enable_result = run_privileged(
                ['systemctl', 'enable', '--now', 'certbot.timer'],
            )

            if enable_result.returncode == 0:
                return {'success': True, 'message': 'Auto-renewal enabled via systemd timer'}

            # Fall back to cron
            cron_job = '0 0,12 * * * root certbot renew --quiet --post-hook "systemctl reload nginx"'
            cron_file = '/etc/cron.d/certbot-renewal'

            run_privileged(['tee', cron_file], input=cron_job + '\n')

            return {'success': True, 'message': 'Auto-renewal configured via cron'}

        except Exception as e:
            return {'success': False, 'error': str(e)}
