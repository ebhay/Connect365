'use client';

import { useEffect, useRef, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap, Polyline, Circle, Tooltip } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Fix for default marker icons in Next.js
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

// Custom user icon with initials
const createCustomIcon = (initials: string, color: string, isOnline: boolean) => {
  const svgIcon = `
    <svg width="40" height="50" viewBox="0 0 40 50" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <filter id="shadow" x="-50%" y="-50%" width="200%" height="200%">
          <feDropShadow dx="0" dy="2" stdDeviation="3" flood-opacity="0.3"/>
        </filter>
      </defs>
      <g filter="url(#shadow)">
        <path d="M20 0C11.716 0 5 6.716 5 15c0 8.284 15 32 15 32s15-23.716 15-32c0-8.284-6.716-15-15-15z" 
              fill="${color}" stroke="white" stroke-width="2"/>
        <circle cx="20" cy="15" r="10" fill="white"/>
        <text x="20" y="20" text-anchor="middle" font-size="10" font-weight="bold" fill="${color}">${initials}</text>
        ${isOnline ? '<circle cx="32" cy="8" r="5" fill="#10b981" stroke="white" stroke-width="2"/>' : ''}
      </g>
    </svg>
  `;
  
  return L.divIcon({
    html: svgIcon,
    className: 'custom-marker-icon',
    iconSize: [40, 50],
    iconAnchor: [20, 50],
    popupAnchor: [0, -50],
  });
};

// Current user icon (special blue marker)
const createCurrentUserIcon = () => {
  const svgIcon = `
    <svg width="40" height="50" viewBox="0 0 40 50" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <filter id="shadow-current" x="-50%" y="-50%" width="200%" height="200%">
          <feDropShadow dx="0" dy="2" stdDeviation="3" flood-opacity="0.4"/>
        </filter>
        <linearGradient id="gradient" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" style="stop-color:#0084ff;stop-opacity:1" />
          <stop offset="100%" style="stop-color:#0066cc;stop-opacity:1" />
        </linearGradient>
      </defs>
      <g filter="url(#shadow-current)">
        <path d="M20 0C11.716 0 5 6.716 5 15c0 8.284 15 32 15 32s15-23.716 15-32c0-8.284-6.716-15-15-15z" 
              fill="url(#gradient)" stroke="white" stroke-width="2"/>
        <circle cx="20" cy="15" r="8" fill="white"/>
        <circle cx="20" cy="15" r="4" fill="#0084ff"/>
      </g>
    </svg>
  `;
  
  return L.divIcon({
    html: svgIcon,
    className: 'custom-marker-icon',
    iconSize: [40, 50],
    iconAnchor: [20, 50],
    popupAnchor: [0, -50],
  });
};

interface Location {
  userId: string;
  userName: string;
  latitude: number;
  longitude: number;
  online: boolean;
}

interface MapViewProps {
  locations: Location[];
  currentLocation?: { latitude: number; longitude: number };
  selectedUserId?: string;
  currentUserId?: string;
}

// Helper functions
const getInitials = (name: string) => {
  return name
    .split(' ')
    .map(word => word[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
};

const getColorForUser = (userId: string) => {
  const colors = [
    '#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A', '#98D8C8',
    '#F7DC6F', '#BB8FCE', '#85C1E2', '#F8B4D9', '#AED6F1'
  ];
  const index = parseInt(userId.slice(-2), 16) % colors.length;
  return colors[index];
};

const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number): string => {
  const R = 6371; // Earth's radius in km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distance = R * c;
  
  if (distance < 1) {
    return `${Math.round(distance * 1000)} m`;
  }
  return `${distance.toFixed(2)} km`;
};

function MapUpdater({ locations, currentLocation }: { locations: Location[]; currentLocation?: { latitude: number; longitude: number } }) {
  const map = useMap();

  useEffect(() => {
    if (locations.length === 0 && !currentLocation) return;

    const bounds: [number, number][] = [];

    if (currentLocation) {
      bounds.push([currentLocation.latitude, currentLocation.longitude]);
    }

    locations.forEach(loc => {
      if (loc.latitude && loc.longitude) {
        bounds.push([loc.latitude, loc.longitude]);
      }
    });

    if (bounds.length > 0) {
      map.fitBounds(bounds as L.LatLngBoundsExpression, { padding: [50, 50], maxZoom: 15 });
    }
  }, [locations, currentLocation, map]);

  return null;
}

export default function MapView({ locations, currentLocation, selectedUserId, currentUserId }: MapViewProps) {
  const [userLocation, setUserLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [mapStyle, setMapStyle] = useState<'standard' | 'satellite'>('standard');

  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setUserLocation({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          });
        },
        (error) => {
          console.error('Geolocation error:', error);
        }
      );
    }
  }, []);

  const displayLocation = currentLocation || userLocation;
  const routePoints: L.LatLngExpression[] = [];

  if (displayLocation && selectedUserId) {
    const selectedUserLocation = locations.find(loc => loc.userId === selectedUserId);
    if (selectedUserLocation && selectedUserLocation.latitude && selectedUserLocation.longitude) {
      routePoints.push([displayLocation.latitude, displayLocation.longitude]);
      routePoints.push([selectedUserLocation.latitude, selectedUserLocation.longitude]);
    }
  }

  if (!displayLocation) {
    return (
      <div style={{ 
        height: '100%', 
        display: 'flex', 
        flexDirection: 'column',
        alignItems: 'center', 
        justifyContent: 'center',
        gap: '1rem',
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        color: 'white'
      }}>
        <div style={{ fontSize: '4rem' }}>📍</div>
        <p style={{ fontSize: '1.2rem', fontWeight: '500' }}>Loading map...</p>
        <div style={{ fontSize: '0.9rem', opacity: 0.8 }}>Detecting your location</div>
      </div>
    );
  }

  // Filter out current user from locations array to avoid duplicate marker
  const otherUserLocations = locations.filter(loc => loc.userId !== currentUserId);

  // Get tile layer URL based on style
  const tileLayerUrl = mapStyle === 'standard' 
    ? "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
    : "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";

  const tileLayerAttribution = mapStyle === 'standard'
    ? '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    : '&copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community';

  return (
    <div style={{ height: '100%', width: '100%', position: 'relative' }}>
      {/* Map Style Toggle */}
      <div style={{
        position: 'absolute',
        top: '1rem',
        right: '1rem',
        zIndex: 1000,
        background: 'white',
        borderRadius: '8px',
        padding: '0.5rem',
        boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
        display: 'flex',
        gap: '0.5rem'
      }}>
        <button
          onClick={() => setMapStyle('standard')}
          style={{
            padding: '0.5rem 1rem',
            borderRadius: '6px',
            border: 'none',
            background: mapStyle === 'standard' ? '#0084ff' : '#f0f0f0',
            color: mapStyle === 'standard' ? 'white' : '#333',
            cursor: 'pointer',
            fontWeight: '600',
            fontSize: '0.85rem',
            transition: 'all 0.2s'
          }}
        >
          🗺️ Standard
        </button>
        <button
          onClick={() => setMapStyle('satellite')}
          style={{
            padding: '0.5rem 1rem',
            borderRadius: '6px',
            border: 'none',
            background: mapStyle === 'satellite' ? '#0084ff' : '#f0f0f0',
            color: mapStyle === 'satellite' ? 'white' : '#333',
            cursor: 'pointer',
            fontWeight: '600',
            fontSize: '0.85rem',
            transition: 'all 0.2s'
          }}
        >
          🛰️ Satellite
        </button>
      </div>

      {/* Location Count Badge */}
      {otherUserLocations.length > 0 && (
        <div style={{
          position: 'absolute',
          top: '1rem',
          left: '1rem',
          zIndex: 1000,
          background: 'white',
          borderRadius: '8px',
          padding: '0.75rem 1rem',
          boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          fontWeight: '600'
        }}>
          <span style={{ fontSize: '1.2rem' }}>👥</span>
          <span>{otherUserLocations.length} {otherUserLocations.length === 1 ? 'member' : 'members'} nearby</span>
        </div>
      )}

      <MapContainer
        center={[displayLocation.latitude, displayLocation.longitude]}
        zoom={13}
        style={{ height: '100%', width: '100%' }}
      >
        <TileLayer
          attribution={tileLayerAttribution}
          url={tileLayerUrl}
        />
        <MapUpdater locations={locations} currentLocation={displayLocation} />

        {/* Current user marker with pulse effect */}
        <Marker 
          position={[displayLocation.latitude, displayLocation.longitude]}
          icon={createCurrentUserIcon()}
        >
          <Popup>
            <div style={{ padding: '0.5rem', minWidth: '150px' }}>
              <div style={{ 
                fontWeight: '700', 
                fontSize: '1rem', 
                marginBottom: '0.5rem',
                color: '#0084ff'
              }}>
                📍 You are here
              </div>
              <div style={{ fontSize: '0.85rem', color: '#666' }}>
                Your current location
              </div>
            </div>
          </Popup>
          <Tooltip permanent direction="top" offset={[0, -50]}>
            <div style={{ 
              background: '#0084ff', 
              color: 'white', 
              padding: '4px 8px', 
              borderRadius: '4px',
              fontWeight: '600',
              fontSize: '0.85rem'
            }}>
              You
            </div>
          </Tooltip>
        </Marker>

        {/* Accuracy circle for current user */}
        <Circle
          center={[displayLocation.latitude, displayLocation.longitude]}
          radius={50}
          pathOptions={{
            fillColor: '#0084ff',
            fillOpacity: 0.1,
            color: '#0084ff',
            weight: 2,
            opacity: 0.4
          }}
        />

        {/* Group member markers with custom icons and labels */}
        {otherUserLocations.map((loc) => {
          if (!loc.latitude || !loc.longitude) return null;
          
          const userInitials = getInitials(loc.userName);
          const userColor = getColorForUser(loc.userId);
          const distance = displayLocation ? calculateDistance(
            displayLocation.latitude,
            displayLocation.longitude,
            loc.latitude,
            loc.longitude
          ) : '';
          
          return (
            <div key={loc.userId}>
              <Marker
                position={[loc.latitude, loc.longitude]}
                icon={createCustomIcon(userInitials, userColor, loc.online)}
              >
                <Popup>
                  <div style={{ padding: '0.75rem', minWidth: '200px' }}>
                    <div style={{ 
                      display: 'flex', 
                      alignItems: 'center', 
                      gap: '0.75rem',
                      marginBottom: '0.75rem'
                    }}>
                      <div style={{
                        width: '40px',
                        height: '40px',
                        borderRadius: '50%',
                        backgroundColor: userColor,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: 'white',
                        fontWeight: '700',
                        fontSize: '1rem'
                      }}>
                        {userInitials}
                      </div>
                      <div>
                        <div style={{ 
                          fontWeight: '700', 
                          fontSize: '1.05rem',
                          marginBottom: '0.25rem'
                        }}>
                          {loc.userName}
                        </div>
                        <div style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          fontSize: '0.85rem',
                          color: loc.online ? '#10b981' : '#ef4444',
                          fontWeight: '600'
                        }}>
                          <span>{loc.online ? '🟢' : '🔴'}</span>
                          <span>{loc.online ? 'Online' : 'Offline'}</span>
                        </div>
                      </div>
                    </div>
                    
                    {distance && (
                      <div style={{
                        background: '#f0f0f0',
                        padding: '0.5rem',
                        borderRadius: '6px',
                        fontSize: '0.85rem',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.5rem'
                      }}>
                        <span>📏</span>
                        <span><strong>{distance}</strong> away</span>
                      </div>
                    )}
                  </div>
                </Popup>
                <Tooltip 
                  permanent 
                  direction="top" 
                  offset={[0, -50]}
                  opacity={0.9}
                >
                  <div style={{ 
                    background: userColor, 
                    color: 'white', 
                    padding: '4px 10px', 
                    borderRadius: '6px',
                    fontWeight: '600',
                    fontSize: '0.85rem',
                    boxShadow: '0 2px 4px rgba(0,0,0,0.2)'
                  }}>
                    {loc.userName}
                  </div>
                </Tooltip>
              </Marker>

              {/* Accuracy circle for each user */}
              <Circle
                center={[loc.latitude, loc.longitude]}
                radius={40}
                pathOptions={{
                  fillColor: userColor,
                  fillOpacity: 0.08,
                  color: userColor,
                  weight: 1,
                  opacity: 0.3
                }}
              />
            </div>
          );
        })}

        {/* Route polyline with enhanced styling */}
        {routePoints.length === 2 && (
          <>
            <Polyline
              positions={routePoints}
              color="#0084ff"
              weight={4}
              opacity={0.7}
              dashArray="10, 10"
            />
            <Polyline
              positions={routePoints}
              color="white"
              weight={6}
              opacity={0.4}
            />
          </>
        )}
      </MapContainer>
    </div>
  );
}


