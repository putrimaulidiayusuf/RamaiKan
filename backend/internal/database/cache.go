package database

import (
	"errors"
	"sync"
	"time"
)

var ErrCacheMiss = errors.New("cache: key not found")

// Cache defines the contract for key-value caching and distributed locks.
type Cache interface {
	Get(key string) (string, error)
	Set(key string, value string, expiration time.Duration) error
	SetNX(key string, value string, expiration time.Duration) (bool, error)
	Del(key string) error
}

type cacheItem struct {
	value      string
	expiredAt  time.Time
	hasExpired bool
}

type InMemoryCache struct {
	mu    sync.RWMutex
	items map[string]cacheItem
}

// NewInMemoryCache returns a thread-safe in-memory cache instance.
func NewInMemoryCache() *InMemoryCache {
	c := &InMemoryCache{
		items: make(map[string]cacheItem),
	}
	// Start clean up ticker
	go c.startCleanup(10 * time.Second)
	return c
}

func (c *InMemoryCache) Get(key string) (string, error) {
	c.mu.RLock()
	defer c.mu.RUnlock()

	item, exists := c.items[key]
	if !exists {
		return "", ErrCacheMiss
	}

	if !item.expiredAt.IsZero() && time.Now().After(item.expiredAt) {
		return "", ErrCacheMiss
	}

	return item.value, nil
}

func (c *InMemoryCache) Set(key string, value string, expiration time.Duration) error {
	c.mu.Lock()
	defer c.mu.Unlock()

	var exp time.Time
	if expiration > 0 {
		exp = time.Now().Add(expiration)
	}

	c.items[key] = cacheItem{
		value:     value,
		expiredAt: exp,
	}
	return nil
}

func (c *InMemoryCache) SetNX(key string, value string, expiration time.Duration) (bool, error) {
	c.mu.Lock()
	defer c.mu.Unlock()

	item, exists := c.items[key]
	if exists && (item.expiredAt.IsZero() || time.Now().Before(item.expiredAt)) {
		return false, nil
	}

	var exp time.Time
	if expiration > 0 {
		exp = time.Now().Add(expiration)
	}

	c.items[key] = cacheItem{
		value:     value,
		expiredAt: exp,
	}
	return true, nil
}

func (c *InMemoryCache) Del(key string) error {
	c.mu.Lock()
	defer c.mu.Unlock()

	delete(c.items, key)
	return nil
}

func (c *InMemoryCache) startCleanup(interval time.Duration) {
	ticker := time.NewTicker(interval)
	for range ticker.C {
		c.mu.Lock()
		now := time.Now()
		for k, v := range c.items {
			if !v.expiredAt.IsZero() && now.After(v.expiredAt) {
				delete(c.items, k)
			}
		}
		c.mu.Unlock()
	}
}
