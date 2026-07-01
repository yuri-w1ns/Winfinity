import { useState, useCallback } from 'react';

/**
 * Hook to manage state synchronized with localStorage
 * @param {string} key - localStorage key
 * @param {any} initialValue - Default value if nothing in storage
 * @returns {[any, Function]} - [storedValue, setValue]
 */
export function useLocalStorage(key, initialValue) {
    // Get from local storage then
    // parse stored json or if none return initialValue
    const [storedValue, setStoredValue] = useState(() => {
        try {
            const item = window.localStorage.getItem(key);
            // Parse stored json or if none return initialValue
            return item ? JSON.parse(item) : initialValue;
        } catch (error) {
            console.error(`Error reading localStorage key "${key}":`, error);
            return initialValue;
        }
    });

    // Return a wrapped version of useState's setter function that ...
    // ... persists the new value to localStorage.
    const setValue = useCallback((value) => {
        try {
            // Use functional update to avoid capturing storedValue in closure
            // This prevents setValue from being recreated on every state change
            setStoredValue(prev => {
                const valueToStore = value instanceof Function ? value(prev) : value;
                window.localStorage.setItem(key, JSON.stringify(valueToStore));
                return valueToStore;
            });
        } catch (error) {
            console.error(`Error saving localStorage key "${key}":`, error);
        }
    }, [key]); // ← только key, без storedValue

    return [storedValue, setValue];
}
