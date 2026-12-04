import { Router } from 'express';
import type { Request, Response } from 'express';
import {
  generateChatbotResponse,
  generateMessagingCoPilotAdvice,
  type ChatHistoryMessage,
  type CoPilotAction
} from '../ai/aiServices.js';
import { isPrivilegedRole, requireFirebaseAuth, type VerifiedFirebaseAuth } from '../../middleware/requireFirebaseAuth.js';
import { supabaseAdmin } from '../../services/dbService.js';
import { isSafeMediaUrl } from '../../services/storageService.js';
import { logger } from '../../services/logger.js';

export const messagingRouter = Router();
messagingRouter.use(requireFirebaseAuth);

function canAccessConversation(conv: any, auth: VerifiedFirebaseAuth): boolean {
  if (!conv) return false;
  if (conv.isAiBot || conv.id === 'conv_ai_assistant') return true;
  return (
    conv.ownerId === auth.uid ||
    conv.participantId === auth.uid ||
    isPrivilegedRole(auth)
  );
}

// In-memory backend database for messaging conversations & threads
let conversations: any[] = [
  {
    id: 'conv_ai_assistant',
    participantId: 'bot_gemini_ai',
    participantName: 'PaikarMart AI Assistant',
    participantAvatar: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=150&h=150&q=80',
    participantRole: 'ai',
    lastMessage: 'Assalamu Alaikum! How can I assist you with wholesale quotes, product search, or local services today?',
    lastMessageTimestamp: 'Just now',
    unreadCount: 0,
    onlineStatus: 'online',
    isAiBot: true
  },
  {
    id: 'conv_samsung_brand',
    ownerId: 'demo_showcase',
    participantId: 'vendor_samsung',
    participantName: 'Samsung Official Brand Shop',
    participantAvatar: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=150&h=150&q=80',
    participantRole: 'vendor',
    lastMessage: 'Yes, the Galaxy S24 Ultra Titanium Black is in stock with 1 Year Official Warranty.',
    lastMessageTimestamp: '10:14 AM',
    unreadCount: 1,
    onlineStatus: 'online',
    productContext: {
      id: 'master_samsung_s24_ultra',
      title: 'Samsung Galaxy S24 Ultra (Titanium Series)',
      price: 1299.00,
      imageUrl: 'https://images.unsplash.com/photo-1707246210664-28a962a7a72d?auto=format&fit=crop&w=300&h=300&q=80',
      isWholesale: false
    }
  },
  {
    id: 'conv_standard_garments',
    ownerId: 'demo_showcase',
    participantId: 'vendor_textile_mill',
    participantName: 'Standard Garments Factory',
    participantAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&h=150&q=80',
    participantRole: 'vendor',
    lastMessage: 'We have dispatched a special custom quote for 500 units of 180 GSM T-shirts.',
    lastMessageTimestamp: 'Yesterday',
    unreadCount: 2,
    onlineStatus: 'online',
    productContext: {
      id: 'master_cotton_tshirt_bulk',
      title: '180 GSM Pre-Shrunk Pure Cotton Crewneck T-Shirt',
      price: 2.80,
      imageUrl: 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?auto=format&fit=crop&w=300&h=300&q=80',
      isWholesale: true
    }
  },
  {
    id: 'conv_coolmaster_ac',
    ownerId: 'demo_showcase',
    participantId: 'vendor_cool_tech',
    participantName: 'CoolMaster AC Service BD',
    participantAvatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=150&h=150&q=80',
    participantRole: 'technician',
    lastMessage: 'Our lead technician will arrive tomorrow at 10:30 AM with jet wash equipment.',
    lastMessageTimestamp: '2 days ago',
    unreadCount: 0,
    onlineStatus: 'offline'
  }
];

let messageThreads: Record<string, any[]> = {
  conv_ai_assistant: [
    {
      id: 'msg_ai_001',
      conversationId: 'conv_ai_assistant',
      senderId: 'bot_gemini_ai',
      senderName: 'PaikarMart AI Assistant',
      senderAvatar: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=150&h=150&q=80',
      text: 'Assalamu Alaikum! I am PaikarMart AI Assistant (powered by Gemini 3.8). Ask me anything about retail products, B2B wholesale MOQ rates, local service booking, or market trends!',
      timestamp: 'Just now',
      isRead: true
    }
  ],
  conv_samsung_brand: [
    {
      id: 'msg_101',
      conversationId: 'conv_samsung_brand',
      senderId: 'user_me',
      senderName: 'Alex Rivera',
      senderAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&h=150&q=80',
      text: 'Assalamu Alaikum! Is the Samsung Galaxy S24 Ultra Titanium Black available for same-day Gulshan delivery?',
      timestamp: '10:05 AM',
      isRead: true
    },
    {
      id: 'msg_102',
      conversationId: 'conv_samsung_brand',
      senderId: 'vendor_samsung',
      senderName: 'Samsung Official Brand Shop',
      senderAvatar: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=150&h=150&q=80',
      text: 'Yes, the Galaxy S24 Ultra Titanium Black is in stock with 1 Year Official Warranty.',
      timestamp: '10:14 AM',
      isRead: false
    }
  ],
  conv_standard_garments: [
    {
      id: 'msg_201',
      conversationId: 'conv_standard_garments',
      senderId: 'user_me',
      senderName: 'Alex Rivera',
      senderAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&h=150&q=80',
      text: 'Hello, I want to order 500 units of Black 180 GSM Cotton T-Shirts. Can you offer a factory rate?',
      timestamp: 'Yesterday 3:30 PM',
      isRead: true
    },
    {
      id: 'msg_202',
      conversationId: 'conv_standard_garments',
      senderId: 'vendor_textile_mill',
      senderName: 'Standard Garments Factory',
      senderAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&h=150&q=80',
      text: 'We have dispatched a special custom quote for 500 units of 180 GSM T-shirts.',
      timestamp: 'Yesterday 4:00 PM',
      isRead: false,
      quoteOffer: {
        price: 2.45,
        quantity: 500,
        status: 'pending',
        notes: 'Includes custom neck tag printing and Gazipur cargo delivery.'
      }
    }
  ],
  conv_coolmaster_ac: [
    {
      id: 'msg_301',
      conversationId: 'conv_coolmaster_ac',
      senderId: 'user_me',
      senderName: 'Alex Rivera',
      senderAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&h=150&q=80',
      text: 'I booked a Split AC Master Jet Wash for tomorrow morning.',
      timestamp: '2 days ago',
      isRead: true
    },
    {
      id: 'msg_302',
      conversationId: 'conv_coolmaster_ac',
      senderId: 'vendor_cool_tech',
      senderName: 'CoolMaster AC Service BD',
      senderAvatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=150&h=150&q=80',
      text: 'Our lead technician will arrive tomorrow at 10:30 AM with jet wash equipment.',
      timestamp: '2 days ago',
      isRead: true
    }
  ]
};

function mapDbConversation(row: Record<string, any>) {
  return {
    id: String(row.id),
    ownerId: String(row.owner_uid),
    participantId: String(row.participant_uid || ''),
    participantName: String(row.participant_name),
    participantAvatar: row.participant_avatar ? String(row.participant_avatar) : undefined,
    participantRole: String(row.participant_role || 'vendor'),
    lastMessage: String(row.last_message || ''),
    lastMessageTimestamp: row.updated_at ? new Date(row.updated_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Just now',
    unreadCount: Number(row.unread_count || 0),
    onlineStatus: 'online',
    productContext: row.product_id
      ? { id: String(row.product_id), title: String(row.product_title || 'Product') }
      : undefined,
  };
}

function mapDbMessage(row: Record<string, any>) {
  return {
    id: String(row.id),
    conversationId: String(row.conversation_id),
    senderId: String(row.sender_uid),
    senderName: String(row.sender_name),
    senderAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&h=150&q=80',
    text: String(row.text || ''),
    timestamp: row.created_at ? new Date(row.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Just now',
    isRead: true,
    isAiSuggested: Boolean(row.is_ai_suggested),
  };
}

async function persistConversation(conv: any) {
  if (!supabaseAdmin || !conv?.id || conv.id === 'conv_ai_assistant') return;
  try {
    await supabaseAdmin.from('conversations').upsert({
      id: conv.id,
      owner_uid: conv.ownerId || 'system',
      participant_uid: conv.participantId || null,
      participant_name: conv.participantName,
      participant_avatar: conv.participantAvatar || null,
      participant_role: conv.participantRole || 'vendor',
      product_id: conv.productContext?.id || null,
      product_title: conv.productContext?.title || null,
      last_message: conv.lastMessage || '',
      unread_count: conv.unreadCount || 0,
      updated_at: new Date().toISOString(),
    });
  } catch {
    // Graceful fallback when migration hasn't run
  }
}

async function persistMessage(msg: any) {
  if (!supabaseAdmin || !msg?.conversationId || msg.conversationId === 'conv_ai_assistant') return;
  try {
    await supabaseAdmin.from('messages').insert({
      conversation_id: msg.conversationId,
      sender_uid: msg.senderId,
      sender_name: msg.senderName,
      text: msg.text || '',
      attachments: msg.quoteOffer ? [msg.quoteOffer] : [],
      is_ai_suggested: msg.senderId === 'bot_gemini_ai',
    });
  } catch {
    // Graceful fallback
  }
}

// GET /api/messages/conversations
messagingRouter.get('/conversations', async (_req: Request, res: Response) => {
  const auth = res.locals.auth as VerifiedFirebaseAuth;
  const visibleMap = new Map<string, any>();

  for (const c of conversations) {
    if (canAccessConversation(c, auth)) visibleMap.set(c.id, c);
  }

  if (supabaseAdmin && /^[a-zA-Z0-9_-]{1,128}$/.test(auth.uid)) {
    try {
      let query = supabaseAdmin.from('conversations').select('*').order('updated_at', { ascending: false }).limit(50);
      if (!isPrivilegedRole(auth)) {
        query = query.or(`owner_uid.eq.${auth.uid},participant_uid.eq.${auth.uid}`);
      }
      const { data, error } = await query;
      if (!error && Array.isArray(data)) {
        for (const row of data) {
          const mapped = mapDbConversation(row);
          if (!visibleMap.has(mapped.id)) visibleMap.set(mapped.id, mapped);
        }
      }
    } catch {
      // Fallback cleanly
    }
  }

  res.json({ success: true, conversations: Array.from(visibleMap.values()) });
});

// GET /api/messages/thread/:conversationId
messagingRouter.get('/thread/:conversationId', async (req: Request, res: Response) => {
  const auth = res.locals.auth as VerifiedFirebaseAuth;
  const { conversationId } = req.params;
  let conv = conversations.find((c) => c.id === conversationId);

  if (!conv && supabaseAdmin) {
    try {
      const { data } = await supabaseAdmin.from('conversations').select('*').eq('id', conversationId).maybeSingle();
      if (data) conv = mapDbConversation(data);
    } catch {
      // Fallback below
    }
  }

  if (!conv) {
    res.status(404).json({ success: false, error: 'Conversation not found.' });
    return;
  }

  if (!canAccessConversation(conv, auth)) {
    res.status(403).json({ success: false, error: 'Forbidden: Not authorized to view this conversation.' });
    return;
  }

  let messages = messageThreads[conversationId] || [];
  if (messages.length === 0 && supabaseAdmin) {
    try {
      const { data } = await supabaseAdmin
        .from('messages')
        .select('*')
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: true })
        .limit(100);
      if (Array.isArray(data) && data.length > 0) {
        messages = data.map(mapDbMessage);
      }
    } catch {
      // Ignore
    }
  }

  conv.unreadCount = 0;

  res.json({ success: true, conversationId, messages });
});

// POST /api/messages/conversations/init (Deterministic buyer-vendor thread creation)
messagingRouter.post('/conversations/init', async (req: Request, res: Response) => {
  const auth = res.locals.auth as VerifiedFirebaseAuth;
  const buyerId = auth.uid;
  const {
    buyer,
    vendor,
    productContext,
    initialMessage
  } = req.body || {};

  if (!vendor?.name) {
    return res.status(400).json({ success: false, error: 'Vendor name is required.' });
  }

  const buyerName = String(buyer?.name || auth.email?.split('@')[0] || 'PaikarMart Member').slice(0, 80);
  const defaultBuyerAvatar =
    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&h=150&q=80';
  const buyerAvatar =
    isSafeMediaUrl(typeof buyer?.avatar === 'string' ? buyer.avatar : undefined) || defaultBuyerAvatar;

  const vendorId = vendor.id || `vendor_${vendor.name.toLowerCase().replace(/[^a-z0-9]/g, '_')}`;
  const existing = conversations.find(
    (c) =>
      c.ownerId === buyerId &&
      (c.participantId === vendorId || c.participantName.toLowerCase().includes(String(vendor.name).toLowerCase()))
  );

  const defaultVendorAvatar =
    'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&h=150&q=80';
  const safeParticipantAvatar =
    isSafeMediaUrl(typeof vendor?.avatar === 'string' ? vendor.avatar : undefined) || defaultVendorAvatar;

  let activeConv = existing;
  if (!activeConv) {
    const convId = `chat_${[buyerId, vendorId].sort().join('_')}`;
    activeConv = {
      id: convId,
      ownerId: buyerId,
      participantId: vendorId,
      participantName: String(vendor.name).slice(0, 120),
      participantAvatar: safeParticipantAvatar,
      participantRole: vendor.role || 'vendor',
      lastMessage: initialMessage || (productContext ? `ইনকোয়ারি: ${productContext.title}` : 'চ্যাট শুরু হয়েছে'),
      lastMessageTimestamp: 'Just now',
      unreadCount: 0,
      onlineStatus: 'online',
      productContext: productContext || undefined
    };
    conversations.unshift(activeConv);
    messageThreads[convId] = [];
  } else if (productContext) {
    activeConv.productContext = productContext;
  }

  await persistConversation(activeConv);

  if (initialMessage) {
    const cleanInitText = String(initialMessage).slice(0, 2000);
    const initMsg = {
      id: `msg_init_${Date.now()}`,
      conversationId: activeConv.id,
      senderId: buyerId,
      senderName: buyerName,
      senderAvatar: buyerAvatar,
      text: cleanInitText,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      isRead: true
    };
    if (!messageThreads[activeConv.id]) messageThreads[activeConv.id] = [];
    messageThreads[activeConv.id].push(initMsg);
    activeConv.lastMessage = cleanInitText;
    activeConv.lastMessageTimestamp = 'Just now';
    await persistMessage(initMsg);
    await persistConversation(activeConv);
  }

  return res.status(200).json({
    success: true,
    conversation: activeConv,
    messages: messageThreads[activeConv.id] || []
  });
});

// POST /api/messages/send
messagingRouter.post('/send', async (req: Request, res: Response) => {
  const {
    conversationId,
    text,
    quoteOffer,
    productContext,
    vendorName,
    senderName: rawSenderName,
    senderAvatar: rawSenderAvatar,
    role = 'general',
    history = []
  } = req.body;
  const auth = res.locals.auth as VerifiedFirebaseAuth;
  const senderId = auth.uid;
  const senderName = String(rawSenderName || auth.email?.split('@')[0] || 'PaikarMart User').trim().slice(0, 80);
  const senderAvatar =
    isSafeMediaUrl(rawSenderAvatar) ||
    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&h=150&q=80';

  let activeConvId = typeof conversationId === 'string' ? conversationId.trim() : '';

  if (activeConvId) {
    let existingConv = conversations.find((c) => c.id === activeConvId);
    if (!existingConv && supabaseAdmin) {
      const { data } = await supabaseAdmin.from('conversations').select('*').eq('id', activeConvId).maybeSingle();
      if (data) {
        existingConv = mapDbConversation(data);
        conversations.unshift(existingConv);
      }
    }
    if (!existingConv) {
      res.status(404).json({ success: false, error: 'Conversation not found.' });
      return;
    }
    if (!canAccessConversation(existingConv, auth)) {
      res.status(403).json({ success: false, error: 'Forbidden: Not authorized to post to this conversation.' });
      return;
    }
  }

  if (!activeConvId) {
    const targetName = String(vendorName || 'Vendor Support').trim().slice(0, 120);
    activeConvId = `conv_${Date.now()}`;
    const newConv = {
      id: activeConvId,
      ownerId: senderId,
      participantId: `vendor_${Date.now()}`,
      participantName: targetName,
      participantAvatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&h=150&q=80',
      participantRole: 'vendor',
      lastMessage: text || 'Quote request sent',
      lastMessageTimestamp: 'Just now',
      unreadCount: 0,
      onlineStatus: 'online',
      productContext: productContext || undefined
    };
    conversations.unshift(newConv);
    messageThreads[activeConvId] = [];
    await persistConversation(newConv);
  }

  const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const userMsg = {
    id: `msg_${Date.now()}`,
    conversationId: activeConvId,
    senderId,
    senderName,
    senderAvatar,
    text: String(text || '').slice(0, 4000),
    timestamp,
    isRead: true,
    quoteOffer: quoteOffer || undefined
  };

  if (!messageThreads[activeConvId]) {
    messageThreads[activeConvId] = [];
  }
  messageThreads[activeConvId].push(userMsg);
  await persistMessage(userMsg);

  const convIndex = conversations.findIndex(c => c.id === activeConvId);
  if (convIndex !== -1) {
    conversations[convIndex].lastMessage =
      text || (quoteOffer ? `B2B Quote proposed: ৳${quoteOffer.price}/unit for ${quoteOffer.quantity} pcs` : 'New message');
    conversations[convIndex].lastMessageTimestamp = 'Just now';
    await persistConversation(conversations[convIndex]);
  }

  // Handle multi-turn AI Assistant response with productContext awareness
  let aiReply = null;
  if (activeConvId === 'conv_ai_assistant' || conversations[convIndex]?.isAiBot) {
    const priorMessages = messageThreads[activeConvId].slice(-11, -1);
    const formattedHistory: ChatHistoryMessage[] =
      Array.isArray(history) && history.length > 0
        ? history
        : priorMessages.map((m: any) => ({
            role: m.senderId === 'bot_gemini_ai' ? 'model' : 'user',
            parts: [{ text: m.text }]
          }));

    const aiText = await generateChatbotResponse(
      formattedHistory,
      text || 'Assist with this B2B quote.',
      role,
      false,
      productContext || conversations[convIndex]?.productContext
    );

    aiReply = {
      id: `msg_ai_${Date.now()}`,
      conversationId: activeConvId,
      senderId: 'bot_gemini_ai',
      senderName: 'PaikarMart AI Assistant',
      senderAvatar: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=150&h=150&q=80',
      text: aiText,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      isRead: true
    };
    messageThreads[activeConvId].push(aiReply);
    if (convIndex !== -1) {
      conversations[convIndex].lastMessage = aiText;
    }
  }

  res.status(201).json({
    success: true,
    message: userMsg,
    aiReply,
    conversationId: activeConvId,
    conversations: conversations.filter((c) => canAccessConversation(c, auth)),
    thread: messageThreads[activeConvId]
  });
});

// POST /api/messages/ai-copilot (Live Buyer-Vendor Chat Gemini Co-Pilot Bridge)
messagingRouter.post('/ai-copilot', async (req: Request, res: Response) => {
  try {
    const {
      conversationId,
      action = 'reply_draft',
      messages,
      productContext,
      userRole = 'buyer',
      targetLang = 'bn'
    } = req.body as {
      conversationId?: string;
      action?: CoPilotAction;
      messages?: any[];
      productContext?: any;
      userRole?: 'buyer' | 'vendor';
      targetLang?: 'bn' | 'en';
    };

    const auth = res.locals.auth as VerifiedFirebaseAuth;
    let conv = conversationId ? conversations.find((c) => c.id === conversationId) : undefined;
    if (conversationId && !conv && supabaseAdmin) {
      const { data } = await supabaseAdmin.from('conversations').select('*').eq('id', conversationId).maybeSingle();
      if (data) conv = mapDbConversation(data);
    }
    if (conversationId && !conv) {
      return res.status(404).json({ success: false, error: 'Conversation not found.' });
    }
    if (conv && !canAccessConversation(conv, auth)) {
      return res.status(403).json({ success: false, error: 'Forbidden: Not authorized to access this conversation.' });
    }
    const threadMessages = Array.isArray(messages) && messages.length > 0
      ? messages
      : (conversationId ? messageThreads[conversationId] || [] : []);

    const advice = await generateMessagingCoPilotAdvice({
      action,
      messages: threadMessages,
      productContext: productContext || conv?.productContext,
      userRole,
      targetLang
    });

    return res.json({ success: true, ...advice });
  } catch (error: any) {
    logger.error('Error in /api/messages/ai-copilot', {
      module: 'messaging',
      error: error instanceof Error ? error.message : String(error)
    });
    return res.status(500).json({
      success: false,
      error: 'AI Co-Pilot analysis failed.',
    });
  }
});

// PATCH /api/messages/quote/:messageId
messagingRouter.patch('/quote/:messageId', (req: Request, res: Response) => {
  const auth = res.locals.auth as VerifiedFirebaseAuth;
  const { messageId } = req.params;
  const { conversationId, status } = req.body || {};

  if (!conversationId || typeof conversationId !== 'string') {
    return res.status(400).json({ success: false, error: 'conversationId is required.' });
  }

  if (!['accepted', 'declined'].includes(status)) {
    return res.status(400).json({ success: false, error: 'Invalid quote status.' });
  }

  const conv = conversations.find((c) => c.id === conversationId);
  if (!conv) {
    return res.status(404).json({ success: false, error: 'Conversation not found.' });
  }
  if (!canAccessConversation(conv, auth)) {
    return res.status(403).json({ success: false, error: 'Forbidden: Not authorized to modify this quote.' });
  }

  const thread = messageThreads[conversationId] || [];
  let updatedMessage = null;

  messageThreads[conversationId] = thread.map((m: any) => {
    if (m.id === messageId && m.quoteOffer) {
      updatedMessage = {
        ...m,
        quoteOffer: { ...m.quoteOffer, status }
      };
      return updatedMessage;
    }
    return m;
  });

  if (!updatedMessage) {
    return res.status(404).json({ success: false, error: 'Quote message not found.' });
  }

  res.json({ success: true, updatedMessage });
});

