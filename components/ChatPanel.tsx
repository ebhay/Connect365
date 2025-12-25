'use client';

import { useEffect, useRef, useState } from 'react';
import { Socket } from 'socket.io-client';

interface Message {
  id: string;
  userId: string;
  userName: string;
  message: string;
  timestamp: string;
}

interface ChatPanelProps {
  socket: Socket | null;
  groupId: string | undefined;
  currentUserId: string | undefined;
}

export default function ChatPanel({ socket, groupId, currentUserId }: ChatPanelProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Don't render if groupId is not provided
  if (!groupId) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', height: '100%', alignItems: 'center', justifyContent: 'center', padding: '2rem' }}>
        <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>💬</div>
        <p style={{ color: 'var(--text-secondary)', fontSize: '1.1rem' }}>Please select a group to start chatting</p>
      </div>
    );
  }

  // Load initial messages
  useEffect(() => {
    if (!groupId) {
      console.log('⚠️ ChatPanel: groupId is undefined, skipping message load');
      setMessages([]);
      return;
    }

    const loadMessages = async () => {
      try {
        const token = localStorage.getItem('token');
        if (!token) {
          console.log('⚠️ ChatPanel: No token found');
          return;
        }

        // Use the same API URL as the main API client
        const apiUrl = typeof window !== 'undefined' 
          ? (process.env as any).NEXT_PUBLIC_SOCKET_URL || 'http://localhost:3001'
          : 'http://localhost:3001';
        console.log(`📥 ChatPanel: Loading messages for group ${groupId}`);
        const response = await fetch(`${apiUrl}/api/chat/${groupId}`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (response.ok) {
          const data = await response.json();
          console.log(`✅ ChatPanel: Loaded ${data.messages?.length || 0} messages`);
          setMessages(data.messages || []);
        } else {
          console.error(`❌ ChatPanel: Failed to load messages - ${response.status}`);
        }
      } catch (error) {
        console.error('❌ ChatPanel: Failed to load messages:', error);
      }
    };

    loadMessages();
  }, [groupId]);

  useEffect(() => {
    if (!groupId) {
      console.log('⚠️ ChatPanel: groupId is undefined, skipping listener setup');
      return;
    }

    if (!socket) {
      console.log('⚠️ ChatPanel: Socket not available');
      return;
    }

    // Wait for socket connection
    const setupListener = () => {
      if (!socket || !socket.connected) {
        console.log('⚠️ ChatPanel: Socket not connected, waiting...');
        if (socket) {
          socket.once('connect', setupListener);
        }
        return () => {}; // Return empty cleanup
      }

      const handleChatMessage = (data: Message & { groupId?: string }) => {
        console.log('💬 ChatPanel: Received chat message:', data);
        // Check if message is for this group and not already in messages
        if (data.id && data.groupId === groupId) {
          setMessages((prev) => {
            // Avoid duplicates
            if (prev.some(msg => msg.id === data.id)) {
              return prev;
            }
            console.log('✅ ChatPanel: Adding message to state');
            return [...prev, data];
          });
        } else {
          console.log(`⏭️ ChatPanel: Ignoring message - groupId mismatch (expected ${groupId}, got ${data.groupId})`);
        }
      };

      socket.on('chat-message', handleChatMessage);
      console.log('✅ ChatPanel: Registered chat-message listener for group', groupId);

      return () => {
        if (socket) {
          socket.off('chat-message', handleChatMessage);
          console.log('🧹 ChatPanel: Removed chat-message listener');
        }
      };
    };

    const cleanup = setupListener();
    return cleanup;
  }, [socket, groupId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!groupId) {
      console.error('❌ ChatPanel: Cannot send message - groupId is undefined');
      alert('Please select a group first.');
      return;
    }

    if (!socket) {
      console.error('❌ ChatPanel: Cannot send message - socket not available');
      alert('Not connected to server. Please refresh the page.');
      return;
    }

    if (!socket.connected) {
      console.error('❌ ChatPanel: Cannot send message - socket not connected');
      alert('Not connected to server. Please refresh the page.');
      return;
    }

    if (!inputMessage.trim()) return;

    const messageToSend = inputMessage.trim();
    console.log(`💬 ChatPanel: Sending message to group ${groupId}:`, messageToSend);
    
    socket.emit('chat-message', {
      groupId,
      message: messageToSend,
    });

    setInputMessage('');
  };

  // Helper function to get user initials for avatar
  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map(word => word[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  // Helper function to get avatar color based on userId
  const getAvatarColor = (userId: string) => {
    const colors = [
      '#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A', '#98D8C8',
      '#F7DC6F', '#BB8FCE', '#85C1E2', '#F8B4D9', '#AED6F1'
    ];
    const index = parseInt(userId.slice(-2), 16) % colors.length;
    return colors[index];
  };

  // Helper function to format time
  const formatTime = (timestamp: string) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffInHours = (now.getTime() - date.getTime()) / (1000 * 60 * 60);
    
    if (diffInHours < 24) {
      return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
    } else {
      return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    }
  };

  return (
    <div style={{ 
      display: 'flex', 
      flexDirection: 'column', 
      height: '100%',
      background: 'linear-gradient(to bottom, #ffffff 0%, #f8f9fa 100%)'
    }}>
      {/* Header */}
      <div style={{ 
        padding: '1.25rem', 
        borderBottom: '2px solid #e9ecef',
        background: 'white',
        boxShadow: '0 2px 8px rgba(0,0,0,0.05)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div style={{ fontSize: '1.5rem' }}>💬</div>
          <div>
            <div style={{ fontWeight: '600', fontSize: '1.1rem' }}>Group Chat</div>
            <div style={{ fontSize: '0.85rem', color: '#6c757d' }}>
              {messages.length} {messages.length === 1 ? 'message' : 'messages'}
            </div>
          </div>
        </div>
      </div>

      {/* Messages Container */}
      <div style={{ 
        flex: 1, 
        overflowY: 'auto', 
        padding: '1.5rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '1rem'
      }}>
        {messages.length === 0 ? (
          <div style={{ 
            display: 'flex', 
            flexDirection: 'column', 
            alignItems: 'center', 
            justifyContent: 'center',
            height: '100%',
            gap: '1rem'
          }}>
            <div style={{ fontSize: '4rem', opacity: 0.3 }}>💭</div>
            <p style={{ 
              color: '#6c757d', 
              textAlign: 'center', 
              fontSize: '1.05rem',
              fontWeight: '500'
            }}>
              No messages yet. Start the conversation!
            </p>
          </div>
        ) : (
          messages.map((msg, index) => {
            const isCurrentUser = msg.userId === currentUserId;
            const showAvatar = !isCurrentUser && (index === 0 || messages[index - 1].userId !== msg.userId);
            
            return (
              <div
                key={msg.id}
                style={{
                  display: 'flex',
                  flexDirection: isCurrentUser ? 'row-reverse' : 'row',
                  gap: '0.75rem',
                  alignItems: 'flex-end',
                }}
              >
                {/* Avatar */}
                {!isCurrentUser && (
                  <div style={{
                    width: '38px',
                    height: '38px',
                    borderRadius: '50%',
                    backgroundColor: showAvatar ? getAvatarColor(msg.userId) : 'transparent',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'white',
                    fontWeight: '600',
                    fontSize: '0.85rem',
                    flexShrink: 0,
                    boxShadow: showAvatar ? '0 2px 8px rgba(0,0,0,0.15)' : 'none',
                  }}>
                    {showAvatar && getInitials(msg.userName)}
                  </div>
                )}

                {/* Message Bubble */}
                <div
                  style={{
                    maxWidth: '65%',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.25rem'
                  }}
                >
                  {/* Username (only for other users and first message in sequence) */}
                  {!isCurrentUser && showAvatar && (
                    <div style={{ 
                      fontSize: '0.8rem', 
                      color: '#6c757d',
                      fontWeight: '600',
                      paddingLeft: '0.75rem'
                    }}>
                      {msg.userName}
                    </div>
                  )}
                  
                  {/* Message Content */}
                  <div
                    style={{
                      backgroundColor: isCurrentUser ? '#0084ff' : 'white',
                      color: isCurrentUser ? 'white' : '#1c1e21',
                      padding: '0.75rem 1rem',
                      borderRadius: isCurrentUser 
                        ? '18px 18px 4px 18px' 
                        : '18px 18px 18px 4px',
                      boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
                      wordWrap: 'break-word',
                      position: 'relative'
                    }}
                  >
                    <div style={{ fontSize: '0.95rem', lineHeight: '1.4' }}>
                      {msg.message}
                    </div>
                    <div style={{ 
                      fontSize: '0.7rem', 
                      opacity: 0.7, 
                      marginTop: '0.35rem',
                      textAlign: 'right'
                    }}>
                      {formatTime(msg.timestamp)}
                    </div>
                  </div>
                </div>

                {/* Spacer for current user messages (to balance avatar space) */}
                {isCurrentUser && (
                  <div style={{ width: '38px', flexShrink: 0 }} />
                )}
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Form */}
      <form 
        onSubmit={sendMessage} 
        style={{ 
          padding: '1rem 1.25rem', 
          borderTop: '2px solid #e9ecef',
          background: 'white',
          boxShadow: '0 -2px 8px rgba(0,0,0,0.05)'
        }}
      >
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          <input
            ref={inputRef}
            type="text"
            className="input"
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            placeholder="Type a message..."
            style={{ 
              flex: 1,
              padding: '0.75rem 1rem',
              borderRadius: '24px',
              border: '2px solid #e9ecef',
              fontSize: '0.95rem',
              outline: 'none',
              transition: 'border-color 0.2s'
            }}
            onFocus={(e) => e.target.style.borderColor = '#0084ff'}
            onBlur={(e) => e.target.style.borderColor = '#e9ecef'}
          />
          <button 
            type="submit" 
            className="btn btn-primary"
            disabled={!inputMessage.trim()}
            style={{
              padding: '0.75rem 1.5rem',
              borderRadius: '24px',
              background: inputMessage.trim() ? 'linear-gradient(135deg, #0084ff 0%, #0066cc 100%)' : '#ccc',
              border: 'none',
              color: 'white',
              fontWeight: '600',
              cursor: inputMessage.trim() ? 'pointer' : 'not-allowed',
              boxShadow: inputMessage.trim() ? '0 4px 12px rgba(0,132,255,0.3)' : 'none',
              transition: 'all 0.2s',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem'
            }}
          >
            <span>Send</span>
            <span style={{ fontSize: '1.1rem' }}>📤</span>
          </button>
        </div>
      </form>
    </div>
  );
}

