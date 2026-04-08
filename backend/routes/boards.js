const express = require('express');
const router = express.Router();
const Board = require('../models/Board');

// Get all boards
router.get('/', async (req, res) => {
    try {
        const boards = await Board.find()
            .sort({ order: 1, createdAt: -1 });
        res.json(boards);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get single board
router.get('/:id', async (req, res) => {
    try {
        const board = await Board.findById(req.params.id);
        if (!board) {
            return res.status(404).json({ error: 'Board not found' });
        }
        res.json(board);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Create new board
router.post('/', async (req, res) => {
    try {
        const { name, description, icon } = req.body;

        const board = new Board({
            name,
            description: description || '',
            icon: icon || '📌'
        });

        await board.save();
        res.status(201).json(board);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

// Update board
router.put('/:id', async (req, res) => {
    try {
        const board = await Board.findByIdAndUpdate(
            req.params.id,
            req.body,
            { new: true, runValidators: true }
        );

        if (!board) {
            return res.status(404).json({ error: 'Board not found' });
        }

        res.json(board);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

// Delete board
router.delete('/:id', async (req, res) => {
    try {
        const board = await Board.findByIdAndDelete(req.params.id);
        if (!board) {
            return res.status(404).json({ error: 'Board not found' });
        }
        res.json({ message: 'Board deleted successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

module.exports = router;
