'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getToken, getUser, removeToken, removeUser } from '@/lib/auth';
import { api } from '@/lib/api';
import { connectSocket, disconnectSocket, getSocket } from '@/lib/socket';
import MapView from '@/components/MapView';
import ChatPanel from '@/components/ChatPanel';

interface Group {
  id: string;
  groupName: string;
  groupCode: string;
  adminId: string;
  members: any[];
}

interface Location {
  userId: string;
  userName: string;
  latitude: number;
  longitude: number;
  online: boolean;
}

export default function DashboardPage() {
  const router = useRouter();
  const [token, setTokenState] = useState<string | null>(null);
  const [user, setUserState] = useState<any>(null);
  const [groups, setGroups] = useState<Group[]>([]);
  const [selectedGroup, setSelectedGroup] = useState<Group | null>(null);
  const [locations, setLocations] = useState<Location[]>([]);
  const [currentLocation, setCurrentLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [showJoinGroup, setShowJoinGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [joinGroupCode, setJoinGroupCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [emergencyMessage, setEmergencyMessage] = useState('');
  const [locationPermission, setLocationPermission] = useState<'granted' | 'denied' | 'prompt'>('prompt');

  useEffect(() => {
    const storedToken = getToken();
    const storedUser = getUser();

    if (!storedToken || !storedUser) {
      router.push('/auth');
      return;
    }

    setTokenState(storedToken);
    setUserState(storedUser);

    // Check location permission with timeout
    if (typeof navigator !== 'undefined' && 'geolocation' in navigator) {
      const timeoutId = setTimeout(() => {
        console.log('Location permission timeout');
      }, 2000);

      navigator.geolocation.getCurrentPosition(
        (position) => {
          clearTimeout(timeoutId);
          setLocationPermission('granted');
          setCurrentLocation({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          });
        },
        (error) => {
          clearTimeout(timeoutId);
          if (error.code === error.PERMISSION_DENIED) {
            setLocationPermission('denied');
          } else {
            setLocationPermission('prompt');
          }
        },
        { enableHighAccuracy: true, timeout: 5000, maximumAge: 0 }
      );
    } else {
      setLocationPermission('denied');
    }

    // Connect socket
    const socket = connectSocket(storedToken);

    // Load groups
    loadGroups(storedToken);

    // Setup socket listeners
    const handleConnected = (data: any) => {
      console.log('✅ Socket connected:', data);
      // Request locations for selected group when socket connects
      if (selectedGroup) {
        console.log(`📍 Requesting locations for group ${selectedGroup.id} after connection`);
        socket.emit('request-locations', { groupId: selectedGroup.id });
      }
    };

    const handleEmergency = (data: any) => {
      console.log('🚨 Emergency alert received:', data);
      // Use browser notification API if available (like Life360)
      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification(`🚨 Emergency Alert from ${data.userName}`, {
          body: `${data.message || 'Emergency situation'}\nLocation: ${data.location.latitude.toFixed(6)}, ${data.location.longitude.toFixed(6)}`,
          icon: '/emergency-icon.png', // You can add an icon
          tag: `emergency-${data.userId}-${Date.now()}`,
          requireInteraction: true,
        });
      }
      
      // Also show alert
      alert(`🚨 EMERGENCY ALERT from ${data.userName}!\n\n${data.message || 'Emergency situation'}\n\nLocation: ${data.location.latitude.toFixed(6)}, ${data.location.longitude.toFixed(6)}\n\nClick OK to view on map.`);
      
      // Optionally center map on emergency location
      if (data.location) {
        setCurrentLocation({
          latitude: data.location.latitude,
          longitude: data.location.longitude,
        });
      }
    };

    // Request notification permission on mount
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }

    socket.on('connected', handleConnected);
    socket.on('emergency', handleEmergency);

    // Also listen for socket connection event
    socket.on('connect', () => {
      console.log('✅ Socket.io connected');
      if (selectedGroup) {
        console.log(`📍 Requesting locations for group ${selectedGroup.id} after socket.io connect`);
        socket.emit('request-locations', { groupId: selectedGroup.id });
      }
    });

    return () => {
      socket.off('connected', handleConnected);
      socket.off('emergency', handleEmergency);
      socket.off('connect');
    };
  }, []);

  // Setup location update listener - needs to react to selectedGroup changes
  useEffect(() => {
    const socket = getSocket();
    if (!socket) {
      console.log('⚠️ Socket not available for location updates');
      return;
    }

    const handleLocationUpdate = (data: Location & { groupId?: string }) => {
      console.log('📍 Received location update:', data);
      // Only update if it's for the selected group
      if (data.groupId && selectedGroup && data.groupId === selectedGroup.id) {
        console.log(`✅ Updating location for ${data.userName} in group ${selectedGroup.id}`);
        setLocations((prev) => {
          const filtered = prev.filter((loc) => loc.userId !== data.userId);
          return [...filtered, {
            userId: data.userId,
            userName: data.userName,
            latitude: data.latitude,
            longitude: data.longitude,
            online: true,
          }];
        });
      } else {
        console.log(`⏭️ Ignoring location update - groupId mismatch or no selected group`);
      }
    };

    socket.on('location-update', handleLocationUpdate);

    return () => {
      socket.off('location-update', handleLocationUpdate);
    };
  }, [selectedGroup]);

  // Setup locations response listener
  useEffect(() => {
    const socket = getSocket();
    if (!socket) {
      console.log('⚠️ Socket not available for locations response');
      return;
    }

    const handleLocationsResponse = (data: { 
      groupId: string; 
      locations: Array<{
        userId: string;
        userName: string;
        online: boolean;
        lastSeen?: Date;
        location?: { latitude: number; longitude: number };
      }>;
    }) => {
      console.log('📍 Received locations response:', data);
      if (data.groupId === selectedGroup?.id) {
        const validLocations = data.locations.filter(loc => loc.location).map(loc => ({
          userId: loc.userId,
          userName: loc.userName,
          latitude: loc.location!.latitude,
          longitude: loc.location!.longitude,
          online: loc.online,
        }));
        console.log(`✅ Setting ${validLocations.length} locations for group ${data.groupId}`);
        setLocations(validLocations);
      } else {
        console.log(`⏭️ Ignoring locations response - groupId mismatch`);
      }
    };

    socket.on('locations-response', handleLocationsResponse);

    return () => {
      socket.off('locations-response', handleLocationsResponse);
    };
  }, [selectedGroup]);

  // Setup user online/offline listeners
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const handleUserOnline = (data: { userId: string; userName: string; groupId: string }) => {
      if (data.groupId === selectedGroup?.id && selectedGroup) {
        socket.emit('request-locations', { groupId: selectedGroup.id });
      }
    };

    const handleUserOffline = (data: { userId: string; userName: string; groupId: string }) => {
      if (data.groupId === selectedGroup?.id && selectedGroup) {
        socket.emit('request-locations', { groupId: selectedGroup.id });
      }
    };

    socket.on('user-online', handleUserOnline);
    socket.on('user-offline', handleUserOffline);

    return () => {
      socket.off('user-online', handleUserOnline);
      socket.off('user-offline', handleUserOffline);
    };
  }, [selectedGroup]);

  // Request location permission explicitly
  const requestLocationPermission = () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser.');
      return;
    }
    
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocationPermission('granted');
        setCurrentLocation({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
      },
      (error) => {
        console.error('Location permission error:', error);
        if (error.code === error.PERMISSION_DENIED) {
          setLocationPermission('denied');
        } else if (error.code === error.POSITION_UNAVAILABLE) {
          alert('Location information is unavailable.');
        } else if (error.code === error.TIMEOUT) {
          alert('Location request timed out. Please try again.');
        }
      },
      { 
        enableHighAccuracy: true, 
        maximumAge: 0,
        timeout: 10000 
      }
    );
  };

  // Get user's current location and send updates (like Life360 - continuous tracking)
  useEffect(() => {
    if (!selectedGroup || !user) return;
    
    // Only start tracking if permission is granted
    if (locationPermission !== 'granted') {
      return;
    }

    let watchId: number | null = null;
    let lastSentTime = 0;
    const LOCATION_UPDATE_INTERVAL = 3000; // Send update every 3 seconds (throttled on server too)

    if (navigator.geolocation) {
      watchId = navigator.geolocation.watchPosition(
        (position) => {
          const loc = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          };
          setCurrentLocation(loc);

          const now = Date.now();
          
          // Update locations array with current user's location (for local display)
          if (user?.id) {
            setLocations((prev) => {
              const filtered = prev.filter((l) => l.userId !== user.id);
              return [...filtered, {
                userId: user.id,
                userName: user.name,
                latitude: loc.latitude,
                longitude: loc.longitude,
                online: true,
              }];
            });
          }

          // Send location update to socket (throttled client-side too)
          if (now - lastSentTime >= LOCATION_UPDATE_INTERVAL) {
            const socket = getSocket();
            if (socket && socket.connected && selectedGroup) {
              console.log(`📍 Sending location update to group ${selectedGroup.id}`);
              socket.emit('location-update', {
                latitude: loc.latitude,
                longitude: loc.longitude,
                groupId: selectedGroup.id,
              });
              lastSentTime = now;
            } else {
              console.log('⚠️ Cannot send location update - socket not connected or no selected group');
            }
          }
        },
        (error) => {
          console.error('Geolocation error:', error);
          if (error.code === error.PERMISSION_DENIED) {
            setLocationPermission('denied');
            alert('Location permission denied. Please enable location services in your browser settings.');
          }
        },
        { 
          enableHighAccuracy: true, 
          maximumAge: 5000,
          timeout: 10000 
        }
      );
    }

    return () => {
      if (watchId !== null) {
        navigator.geolocation.clearWatch(watchId);
      }
    };
  }, [selectedGroup, user, locationPermission]);

  useEffect(() => {
    if (selectedGroup && token) {
      // Clear old locations when switching groups
      setLocations([]);
      
      const socket = getSocket();
      if (socket && socket.connected) {
        console.log(`📍 Requesting locations for group ${selectedGroup.id}`);
        // Request locations for the selected group
        socket.emit('request-locations', { groupId: selectedGroup.id });
      } else {
        console.log('⚠️ Socket not connected, cannot request locations');
      }
    } else {
      // Clear locations when no group is selected
      setLocations([]);
    }
  }, [selectedGroup, token]);

  const loadGroups = async (authToken: string) => {
    try {
      const response = await api.getMyGroups(authToken);
      setGroups(response.groups);
      if (response.groups.length > 0 && !selectedGroup) {
        setSelectedGroup(response.groups[0]);
      }
      setError(''); // Clear any previous errors
    } catch (err: any) {
      console.error('Load groups error:', err);
      const errorMsg = err.message || 'Failed to load groups';
      setError(errorMsg);
      
      // If it's a connection error, show more helpful message
      if (errorMsg.includes('Cannot connect to backend')) {
        setError('Cannot connect to backend server. Make sure the server is running on port 3001.');
      }
    }
  };

  const handleCreateGroup = async () => {
    if (!token || !newGroupName.trim()) return;

    setLoading(true);
    setError('');

    try {
      const response = await api.createGroup(token, newGroupName.trim());
      await loadGroups(token);
      setSelectedGroup(response.group);
      setShowCreateGroup(false);
      setNewGroupName('');
      setError(''); // Clear errors on success
    } catch (err: any) {
      console.error('Create group error:', err);
      const errorMsg = err.message || 'Failed to create group';
      setError(errorMsg);
      
      if (errorMsg.includes('Cannot connect to backend')) {
        setError('Cannot connect to backend server. Make sure the server is running on port 3001.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleJoinGroup = async () => {
    if (!token || !joinGroupCode.trim() || joinGroupCode.length !== 7) {
      setError('Please enter a valid 7-digit group code');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const response = await api.joinGroup(token, joinGroupCode.trim());
      await loadGroups(token);
      setSelectedGroup(response.group);
      setShowJoinGroup(false);
      setJoinGroupCode('');
      setError(''); // Clear errors on success
    } catch (err: any) {
      console.error('Join group error:', err);
      const errorMsg = err.message || 'Failed to join group';
      setError(errorMsg);
      
      if (errorMsg.includes('Cannot connect to backend')) {
        setError('Cannot connect to backend server. Make sure the server is running on port 3001.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleEmergency = () => {
    if (!selectedGroup) {
      alert('Please select a group first');
      return;
    }

    const socket = getSocket();
    if (!socket || !socket.connected) {
      alert('Not connected to server. Please wait for connection.');
      return;
    }

    if (!currentLocation) {
      alert('Location not available. Please enable location services.');
      return;
    }

    const confirmed = confirm(`🚨 Send emergency alert to ${selectedGroup.groupName}?\n\nThis will notify all group members.`);
    if (!confirmed) return;

    console.log('🚨 Sending emergency alert:', {
      groupId: selectedGroup.id,
      message: emergencyMessage.trim() || 'Emergency situation',
      location: currentLocation,
    });

    socket.emit('emergency', {
      groupId: selectedGroup.id,
      message: emergencyMessage.trim() || 'Emergency situation',
    });

    // Listen for emergency errors
    const handleEmergencyError = (error: any) => {
      alert(`Failed to send emergency: ${error.message}`);
      socket.off('emergency-error', handleEmergencyError);
    };
    socket.once('emergency-error', handleEmergencyError);

    setEmergencyMessage('');
    alert('Emergency alert sent! All group members will be notified.');
  };

  const handleLogout = () => {
    removeToken();
    removeUser();
    disconnectSocket();
    router.push('/auth');
  };

  const groupMembers = selectedGroup?.members || [];

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', overflow: 'hidden', background: '#f8f9fa' }}>
      {/* Material Design Header */}
      <header style={{ 
        padding: '0 1.5rem', 
        height: '64px',
        backgroundColor: '#1a73e8', 
        boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        color: 'white'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={{ fontSize: '1.5rem' }}>📍</div>
          <h1 style={{ fontSize: '1.375rem', fontWeight: '500', margin: 0 }}>Location Tracker</h1>
        </div>
        <div style={{ display: 'flex', gap: '1.5rem', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div style={{
              width: '36px',
              height: '36px',
              borderRadius: '50%',
              background: 'rgba(255,255,255,0.2)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: '600',
              fontSize: '0.9rem'
            }}>
              {user?.name?.charAt(0).toUpperCase()}
            </div>
            <span style={{ fontWeight: '500' }}>{user?.name}</span>
          </div>
          <button 
            onClick={handleLogout} 
            style={{
              padding: '0.5rem 1.25rem',
              border: 'none',
              borderRadius: '4px',
              background: 'rgba(255,255,255,0.2)',
              color: 'white',
              fontWeight: '500',
              cursor: 'pointer',
              transition: 'background 0.2s',
              fontSize: '0.875rem'
            }}
            onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.3)'}
            onMouseLeave={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.2)'}
          >
            Logout
          </button>
        </div>
      </header>

      {/* Main Content */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        {/* Material Sidebar */}
        <aside style={{ 
          width: '320px', 
          backgroundColor: 'white', 
          boxShadow: '2px 0 8px rgba(0,0,0,0.05)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden'
        }}>
          {/* Groups Section */}
          <div style={{ padding: '1.25rem', borderBottom: '1px solid #e0e0e0' }}>
            <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1rem' }}>
              <button 
                onClick={() => setShowCreateGroup(true)} 
                style={{ 
                  flex: 1, 
                  fontSize: '0.875rem', 
                  padding: '0.625rem',
                  border: 'none',
                  borderRadius: '4px',
                  background: '#1a73e8',
                  color: 'white',
                  fontWeight: '500',
                  cursor: 'pointer',
                  boxShadow: '0 1px 2px rgba(0,0,0,0.1)',
                  transition: 'all 0.2s'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = '#1557b0';
                  e.currentTarget.style.boxShadow = '0 2px 4px rgba(0,0,0,0.15)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = '#1a73e8';
                  e.currentTarget.style.boxShadow = '0 1px 2px rgba(0,0,0,0.1)';
                }}
              >
                ➕ Create
              </button>
              <button 
                onClick={() => setShowJoinGroup(true)} 
                style={{ 
                  flex: 1, 
                  fontSize: '0.875rem', 
                  padding: '0.625rem',
                  border: '1px solid #1a73e8',
                  borderRadius: '4px',
                  background: 'white',
                  color: '#1a73e8',
                  fontWeight: '500',
                  cursor: 'pointer',
                  transition: 'all 0.2s'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = '#f0f7ff';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'white';
                }}
              >
                Join
              </button>
            </div>

            {error && (
              <div style={{ 
                padding: '0.5rem', 
                marginBottom: '0.5rem', 
                backgroundColor: '#fee2e2', 
                color: '#dc2626', 
                borderRadius: '0.25rem',
                fontSize: '0.75rem'
              }}>
                {error}
              </div>
            )}

            <div style={{ maxHeight: '200px', overflowY: 'auto' }}>
              {groups.map((group) => (
                <div
                  key={group.id}
                  onClick={() => setSelectedGroup(group)}
                  style={{
                    padding: '1rem',
                    marginBottom: '0.625rem',
                    backgroundColor: selectedGroup?.id === group.id ? '#e8f0fe' : 'white',
                    color: selectedGroup?.id === group.id ? '#1a73e8' : '#202124',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    border: selectedGroup?.id === group.id ? '2px solid #1a73e8' : '1px solid #dadce0',
                    transition: 'all 0.2s',
                    boxShadow: selectedGroup?.id === group.id ? '0 2px 4px rgba(26,115,232,0.15)' : '0 1px 2px rgba(0,0,0,0.05)'
                  }}
                  onMouseEnter={(e) => {
                    if (selectedGroup?.id !== group.id) {
                      e.currentTarget.style.backgroundColor = '#f8f9fa';
                      e.currentTarget.style.boxShadow = '0 2px 4px rgba(0,0,0,0.1)';
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (selectedGroup?.id !== group.id) {
                      e.currentTarget.style.backgroundColor = 'white';
                      e.currentTarget.style.boxShadow = '0 1px 2px rgba(0,0,0,0.05)';
                    }
                  }}
                >
                  <div style={{ fontWeight: '500', fontSize: '0.9375rem', marginBottom: '0.25rem' }}>
                    {group.groupName}
                  </div>
                  <div style={{ fontSize: '0.75rem', opacity: 0.7 }}>
                    Code: {group.groupCode}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Members Section */}
          {selectedGroup && (
            <div style={{ flex: 1, padding: '1.25rem', overflowY: 'auto' }}>
              <h3 style={{ marginBottom: '1rem', fontSize: '1rem', fontWeight: '500', color: '#5f6368' }}>
                Members ({groupMembers.length})
              </h3>
              {groupMembers.map((member: any, index: number) => {
                const memberId = member._id?.toString() || member.id || `member-${index}`;
                const memberName = member.name || 'Unknown';
                const isOnline = member.online || false;
                
                return (
                <div
                  key={memberId}
                  onClick={() => setSelectedUserId(memberId === selectedUserId ? null : memberId)}
                  style={{
                    padding: '0.875rem',
                    marginBottom: '0.625rem',
                    backgroundColor: memberId === selectedUserId ? '#e8f0fe' : 'white',
                    color: '#202124',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    border: memberId === selectedUserId ? '2px solid #1a73e8' : '1px solid #dadce0',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    transition: 'all 0.2s',
                    boxShadow: memberId === selectedUserId ? '0 2px 4px rgba(26,115,232,0.15)' : '0 1px 2px rgba(0,0,0,0.05)'
                  }}
                  onMouseEnter={(e) => {
                    if (memberId !== selectedUserId) {
                      e.currentTarget.style.backgroundColor = '#f8f9fa';
                      e.currentTarget.style.boxShadow = '0 2px 4px rgba(0,0,0,0.1)';
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (memberId !== selectedUserId) {
                      e.currentTarget.style.backgroundColor = 'white';
                      e.currentTarget.style.boxShadow = '0 1px 2px rgba(0,0,0,0.05)';
                    }
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <div style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '50%',
                      background: memberId === selectedUserId ? '#1a73e8' : '#f1f3f4',
                      color: memberId === selectedUserId ? 'white' : '#5f6368',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontWeight: '600',
                      fontSize: '0.8rem'
                    }}>
                      {memberName.charAt(0).toUpperCase()}
                    </div>
                    <span style={{ fontWeight: '500', fontSize: '0.9rem' }}>{memberName}</span>
                  </div>
                  <span style={{ 
                    fontSize: '0.75rem', 
                    color: isOnline ? '#34a853' : '#9aa0a6',
                    fontWeight: '500'
                  }}>
                    {isOnline ? '● Online' : '○ Offline'}
                  </span>
                </div>
              );
              })}
            </div>
          )}

          {/* Emergency Button */}
          {selectedGroup && (
            <div style={{ padding: '1.25rem', borderTop: '1px solid #e0e0e0', background: '#fff9e6' }}>
              <input
                type="text"
                className="input"
                value={emergencyMessage}
                onChange={(e) => setEmergencyMessage(e.target.value)}
                placeholder="Emergency message (optional)"
                style={{ marginBottom: '0.75rem', fontSize: '0.875rem' }}
              />
              <button 
                onClick={handleEmergency} 
                style={{
                  width: '100%',
                  padding: '0.75rem',
                  border: 'none',
                  borderRadius: '4px',
                  background: '#ea4335',
                  color: 'white',
                  fontWeight: '600',
                  cursor: 'pointer',
                  boxShadow: '0 2px 4px rgba(234,67,53,0.3)',
                  transition: 'all 0.2s',
                  fontSize: '0.875rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.5rem'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = '#d33828';
                  e.currentTarget.style.boxShadow = '0 4px 8px rgba(234,67,53,0.4)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = '#ea4335';
                  e.currentTarget.style.boxShadow = '0 2px 4px rgba(234,67,53,0.3)';
                }}
              >
                <span>🚨</span>
                <span>Emergency Alert</span>
              </button>
            </div>
          )}
        </aside>

        {/* Map and Chat */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
          <div style={{ flex: 1, position: 'relative' }}>
            {locationPermission === 'denied' ? (
              <div style={{ 
                height: '100%', 
                display: 'flex', 
                flexDirection: 'column',
                alignItems: 'center', 
                justifyContent: 'center',
                gap: '1.5rem',
                padding: '2rem',
                background: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
                color: 'white'
              }}>
                <div style={{ fontSize: '4rem', animation: 'pulse 2s infinite' }}>🔒</div>
                <div style={{ textAlign: 'center' }}>
                  <h2 style={{ fontSize: '1.5rem', fontWeight: '500', marginBottom: '0.75rem' }}>
                    Location Access Blocked
                  </h2>
                  <p style={{ fontSize: '1rem', opacity: 0.9, maxWidth: '450px', lineHeight: '1.6' }}>
                    Location services are blocked. Please enable them in your browser settings to use location tracking features.
                  </p>
                </div>
                <button 
                  onClick={requestLocationPermission}
                  className="btn btn-primary"
                  style={{ marginTop: '1rem' }}
                >
                  Request Location Permission
                </button>
                <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginTop: '1rem' }}>
                  Or check your browser's permission settings for this site.
                </p>
              </div>
            ) : locationPermission === 'prompt' || !currentLocation ? (
              <div style={{ 
                height: '100%', 
                display: 'flex', 
                flexDirection: 'column',
                alignItems: 'center', 
                justifyContent: 'center',
                gap: '1.5rem',
                padding: '2rem',
                background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                color: 'white'
              }}>
                <div style={{ fontSize: '4rem', animation: 'pulse 2s infinite' }}>📍</div>
                <div style={{ textAlign: 'center' }}>
                  <h2 style={{ fontSize: '1.5rem', fontWeight: '500', marginBottom: '0.75rem' }}>
                    Location Access Required
                  </h2>
                  <p style={{ fontSize: '1rem', opacity: 0.9, maxWidth: '400px' }}>
                    Enable location services to see your position and share it with your group members
                  </p>
                </div>
                <button 
                  onClick={requestLocationPermission}
                  style={{
                    padding: '0.875rem 2rem',
                    border: 'none',
                    borderRadius: '24px',
                    background: 'white',
                    color: '#667eea',
                    fontWeight: '600',
                    fontSize: '1rem',
                    cursor: 'pointer',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
                    transition: 'all 0.2s',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.transform = 'translateY(-2px)';
                    e.currentTarget.style.boxShadow = '0 6px 16px rgba(0,0,0,0.25)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.transform = 'translateY(0)';
                    e.currentTarget.style.boxShadow = '0 4px 12px rgba(0,0,0,0.2)';
                  }}
                >
                  <span>📍</span>
                  <span>Enable Location</span>
                </button>
              </div>
            ) : (
              <MapView 
                locations={locations} 
                currentLocation={currentLocation}
                selectedUserId={selectedUserId || undefined}
                currentUserId={user?.id}
              />
            )}
          </div>

          {/* Chat Panel */}
          {selectedGroup && selectedGroup.id && user?.id && (
            <div style={{ height: '350px', borderTop: '2px solid #e0e0e0', boxShadow: '0 -2px 8px rgba(0,0,0,0.05)' }}>
              <ChatPanel 
                socket={getSocket()} 
                groupId={selectedGroup.id}
                currentUserId={user.id}
              />
            </div>
          )}
        </div>
      </div>

      {/* Create Group Modal */}
      {showCreateGroup && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0,0,0,0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
        }}>
          <div className="card" style={{ width: '90%', maxWidth: '400px' }}>
            <h2 style={{ marginBottom: '1rem' }}>Create Group</h2>
            <input
              type="text"
              className="input"
              value={newGroupName}
              onChange={(e) => setNewGroupName(e.target.value)}
              placeholder="Group name"
              style={{ marginBottom: '1rem' }}
            />
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button 
                onClick={() => {
                  setShowCreateGroup(false);
                  setNewGroupName('');
                }}
                className="btn"
                style={{ flex: 1, backgroundColor: 'var(--border-color)' }}
              >
                Cancel
              </button>
              <button 
                onClick={handleCreateGroup}
                className="btn btn-primary"
                style={{ flex: 1 }}
                disabled={loading || !newGroupName.trim()}
              >
                {loading ? 'Creating...' : 'Create'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Join Group Modal */}
      {showJoinGroup && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0,0,0,0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
        }}>
          <div className="card" style={{ width: '90%', maxWidth: '400px' }}>
            <h2 style={{ marginBottom: '1rem' }}>Join Group</h2>
            <input
              type="text"
              className="input"
              value={joinGroupCode}
              onChange={(e) => setJoinGroupCode(e.target.value.replace(/\D/g, '').slice(0, 7))}
              placeholder="7-digit group code"
              maxLength={7}
              style={{ marginBottom: '1rem' }}
            />
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button 
                onClick={() => {
                  setShowJoinGroup(false);
                  setJoinGroupCode('');
                }}
                className="btn"
                style={{ flex: 1, backgroundColor: 'var(--border-color)' }}
              >
                Cancel
              </button>
              <button 
                onClick={handleJoinGroup}
                className="btn btn-primary"
                style={{ flex: 1 }}
                disabled={loading || joinGroupCode.length !== 7}
              >
                {loading ? 'Joining...' : 'Join'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

