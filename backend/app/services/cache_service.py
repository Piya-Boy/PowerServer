"""
Cache service with Redis backend and in-memory fallback.

Provides a unified caching interface that uses Redis when available,
falling back to a simple in-memory dict cache when Redis is not configured
or unavailable.
"""

import json
import time
import logging
import functools
import hashlib
from typing import Any, Optional, Dict
from datetime import datetime

logger = logging.getLogger(__name__)


class InMemoryCache:
    """Simple in-memory cache with TTL support (fallback when Redis unavailable)."""

    def __init__(self):
        self._store: Dict[str, dict] = {}
        self._hits = 0
        self._misses = 0

    def get(self, key: str) -> Optional[Any]:
        entry = self._store.get(key)
        if entry is None:
            self._misses += 1
            return None
        if entry['expires_at'] and time.time() > entry['expires_at']:
            del self._store[key]
            self._misses += 1
            return None
        self._hits += 1
        return entry['value']

    def set(self, key: str, value: Any, ttl: int = 60) -> bool:
        self._store[key] = {
            'value': value,
            'expires_at': time.time() + ttl if ttl > 0 else None,
            'created_at': time.time()
        }
        return True

    def delete(self, key: str) -> bool:
        return self._store.pop(key, None) is not None

    def clear(self) -> int:
        count = len(self._store)
        self._store.clear()
        self._hits = 0
        self._misses = 0
        return count

    def keys(self, pattern: str = '*') -> list:
        """Get keys matching pattern (simple prefix match for in-memory)."""
        if pattern == '*':
            return list(self._store.keys())
        prefix = pattern.rstrip('*')
        return [k for k in self._store.keys() if k.startswith(prefix)]

    def get_stats(self) -> dict:
        # Clean expired entries first
        now = time.time()
        expired = [k for k, v in self._store.items()
                    if v['expires_at'] and now > v['expires_at']]
        for k in expired:
            del self._store[k]

        total = self._hits + self._misses
        return {
            'backend': 'memory',
            'keys': len(self._store),
            'hits': self._hits,
            'misses': self._misses,
            'hit_rate': round(self._hits / total * 100, 1) if total > 0 else 0,
            'total_requests': total,
        }


class RedisCache:
    """Redis-backed cache implementation."""

    def __init__(self, redis_client):
        self._redis = redis_client
        self._hits = 0
        self._misses = 0

    def get(self, key: str) -> Optional[Any]:
        try:
            data = self._redis.get(key)
            if data is None:
                self._misses += 1
                return None
            self._hits += 1
            return json.loads(data)
        except Exception as e:
            logger.warning(f'Redis GET error: {e}')
            self._misses += 1
            return None

    def set(self, key: str, value: Any, ttl: int = 60) -> bool:
        try:
            data = json.dumps(value, default=str)
            if ttl > 0:
                self._redis.setex(key, ttl, data)
            else:
                self._redis.set(key, data)
            return True
        except Exception as e:
            logger.warning(f'Redis SET error: {e}')
            return False

    def delete(self, key: str) -> bool:
        try:
            return self._redis.delete(key) > 0
        except Exception as e:
            logger.warning(f'Redis DELETE error: {e}')
            return False

    def clear(self) -> int:
        try:
            keys = self._redis.keys('serverkit:*')
            if keys:
                count = self._redis.delete(*keys)
                self._hits = 0
                self._misses = 0
                return count
            return 0
        except Exception as e:
            logger.warning(f'Redis CLEAR error: {e}')
            return 0

    def keys(self, pattern: str = '*') -> list:
        try:
            return [k.decode() if isinstance(k, bytes) else k
                    for k in self._redis.keys(f'serverkit:{pattern}')]
        except Exception as e:
            logger.warning(f'Redis KEYS error: {e}')
            return []

    def get_stats(self) -> dict:
        total = self._hits + self._misses
        stats = {
            'backend': 'redis',
            'hits': self._hits,
            'misses': self._misses,
            'hit_rate': round(self._hits / total * 100, 1) if total > 0 else 0,
            'total_requests': total,
        }
        try:
            info = self._redis.info('memory')
            stats['redis_memory'] = info.get('used_memory_human', 'N/A')
            stats['redis_keys'] = self._redis.dbsize()
        except Exception:
            pass
        return stats


class CacheService:
    """
    Unified cache service.

    Automatically detects Redis availability and falls back to in-memory cache.
    All keys are namespaced with 'serverkit:' prefix.
    """

    _instance: Optional['CacheService'] = None
    _cache = None
    _enabled = True

    @classmethod
    def init_app(cls, app):
        """Initialize cache service with Flask app config."""
        instance = cls()
        redis_url = app.config.get('REDIS_URL', '')
        cache_enabled = app.config.get('CACHE_ENABLED', True)

        instance._enabled = cache_enabled

        if not cache_enabled:
            logger.info('Cache is disabled by configuration')
            instance._cache = InMemoryCache()
            cls._instance = instance
            return instance

        if redis_url:
            try:
                import redis
                client = redis.from_url(redis_url, decode_responses=True)
                client.ping()
                instance._cache = RedisCache(client)
                logger.info(f'Cache initialized with Redis: {redis_url}')
            except ImportError:
                logger.warning('redis package not installed, using in-memory cache')
                instance._cache = InMemoryCache()
            except Exception as e:
                logger.warning(f'Redis unavailable ({e}), using in-memory cache')
                instance._cache = InMemoryCache()
        else:
            logger.info('No REDIS_URL configured, using in-memory cache')
            instance._cache = InMemoryCache()

        cls._instance = instance
        return instance

    @classmethod
    def get_instance(cls) -> 'CacheService':
        if cls._instance is None:
            # Auto-initialize with in-memory cache if not initialized
            instance = cls()
            instance._cache = InMemoryCache()
            cls._instance = instance
        return cls._instance

    def _make_key(self, key: str) -> str:
        """Namespace the key."""
        if key.startswith('serverkit:'):
            return key
        return f'serverkit:{key}'

    def get(self, key: str) -> Optional[Any]:
        if not self._enabled:
            return None
        return self._cache.get(self._make_key(key))

    def set(self, key: str, value: Any, ttl: int = 60) -> bool:
        if not self._enabled:
            return False
        return self._cache.set(self._make_key(key), value, ttl)

    def delete(self, key: str) -> bool:
        return self._cache.delete(self._make_key(key))

    def clear(self) -> int:
        return self._cache.clear()

    def get_stats(self) -> dict:
        stats = self._cache.get_stats()
        stats['enabled'] = self._enabled
        return stats


def cached(ttl: int = 60, key_prefix: str = ''):
    """
    Decorator to cache Flask endpoint responses.

    Args:
        ttl: Time-to-live in seconds
        key_prefix: Optional prefix for the cache key
    """
    def decorator(f):
        @functools.wraps(f)
        def wrapper(*args, **kwargs):
            cache = CacheService.get_instance()

            # Build cache key from function name + request args
            from flask import request
            key_parts = [key_prefix or f.__name__]
            if request.args:
                sorted_args = sorted(request.args.items())
                args_hash = hashlib.md5(str(sorted_args).encode()).hexdigest()[:8]
                key_parts.append(args_hash)
            cache_key = ':'.join(key_parts)

            # Try cache
            result = cache.get(cache_key)
            if result is not None:
                return result

            # Execute function and cache result
            result = f(*args, **kwargs)

            # Only cache successful JSON responses (tuples with status or dicts)
            if isinstance(result, dict):
                cache.set(cache_key, result, ttl)
            elif isinstance(result, tuple) and len(result) >= 1:
                data = result[0]
                status = result[1] if len(result) > 1 else 200
                if isinstance(status, int) and status < 400 and isinstance(data, dict):
                    cache.set(cache_key, data, ttl)

            return result
        return wrapper
    return decorator
