import { Router } from 'express';
import Match from '../models/Match.js';
import ChatMessage from '../models/ChatMessage.js';
import { authenticate } from '../middleware/auth.js';
import { moderateChatMessage } from '../services/gemini.js';
import { broadcastChat } from '../ws/hub.js';

const router = Router();

router.get('/:id/chat', async (req, res, next) => {
  try {
    const matchId = req.params.id.trim();

    const exists = await Match.exists({ matchId });
    if (!exists) {
      return res.status(404).json({ error: `Match '${matchId}' not found.` });
    }

    const latest = await ChatMessage.find({ matchId })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    return res.status(200).json({ messages: latest.reverse() });
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/chat', authenticate, async (req, res, next) => {
  try {
    const matchId = req.params.id.trim();
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';

    if (!text) {
      return res.status(400).json({ error: 'Chat message text is required.' });
    }
    if (text.length > 500) {
      return res
        .status(400)
        .json({ error: 'Chat message must be 500 characters or fewer.' });
    }

    const exists = await Match.exists({ matchId });
    if (!exists) {
      return res.status(404).json({ error: `Match '${matchId}' not found.` });
    }

    const moderation = await moderateChatMessage(text);
    if (!moderation.allowed) {
      return res.status(400).json({
        error: moderation.reason || 'Message rejected by moderation.',
      });
    }

    const chatDoc = await ChatMessage.create({
      matchId,
      userId: req.user.userId,
      username: req.user.name,
      role: req.user.role,
      text,
    });

    broadcastChat(matchId, chatDoc);

    return res.status(201).json({ message: chatDoc.toObject() });
  } catch (err) {
    return next(err);
  }
});

export default router;
