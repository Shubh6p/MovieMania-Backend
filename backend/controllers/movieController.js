const Movie = require('../models/Movies');
const { logNotification } = require('../utils/logger');

exports.list = async (req, res) => {
  try {
    const { page, limit, category, q } = req.query;
    const filter = {};

    if (category) {
      filter.category = { $regex: new RegExp(`^${category}$`, 'i') };
    }
    if (q) {
      const rx = new RegExp(q, 'i');
      filter.$or = [{ title: rx }, { details: rx }];
    }

    if (page || limit) {
      const pageNum = Math.max(1, parseInt(page, 10) || 1);
      const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
      const [items, total] = await Promise.all([
        Movie.find(filter)
          .sort({ createdAt: -1 })
          .skip((pageNum - 1) * limitNum)
          .limit(limitNum),
        Movie.countDocuments(filter),
      ]);
      return res.json({
        items,
        total,
        page: pageNum,
        totalPages: Math.ceil(total / limitNum),
      });
    }

    const movies = await Movie.find(filter).sort({ createdAt: -1 });
    res.json(movies);
  } catch (e) {
    res.status(500).json({ error: 'Failed to fetch movies.' });
  }
};

exports.getById = async (req, res) => {
  try {
    const movie = await Movie.findById(req.params.id);
    if (!movie) return res.status(404).json({ error: 'Movie not found' });
    res.json(movie);
  } catch (e) {
    res.status(500).json({ error: 'Error fetching movie' });
  }
};

exports.create = async (req, res) => {
  try {
    const movie = new Movie(req.body);
    await movie.save();
    logNotification(`Movie added: ${req.body.title}`);
    res.status(201).json(movie);
  } catch (e) {
    res.status(500).json({ error: 'Failed to add movie.' });
  }
};

exports.updateByCustomId = async (req, res) => {
  try {
    const movie = await Movie.findOneAndUpdate({ id: req.params.id }, req.body, { new: true });
    if (!movie) return res.status(404).send('❌ Movie not found.');
    logNotification(`Post updated: ${req.params.id}`);
    res.send('✅ Post updated.');
  } catch (e) {
    res.status(500).send('❌ Internal server error.');
  }
};

exports.deleteByCustomId = async (req, res) => {
  try {
    const { id } = req.body;
    if (!id) {
      return res.status(400).json({ success: false, error: 'Missing movie ID.' });
    }

    const movie = await Movie.findOne({ id });
    if (!movie) return res.status(404).json({ success: false, error: '❌ Movie not found.' });

    const posterUrl = movie.poster;
    let publicId = null;
    if (posterUrl) {
      const match = posterUrl.match(/\/([^\/]+)\.(jpg|jpeg|png)$/);
      publicId = match ? `MovieManiaPosters/${match[1]}` : null;
    }

    if (publicId) {
      try {
        const { cloudinary } = require('../config/cloudinary');
        const result = await cloudinary.uploader.destroy(publicId);
        if (result.result !== 'not found') {
          console.log('🧹 Cloudinary deleted:', publicId);
        }
      } catch (cloudinaryErr) {
        console.error('⚠️ Cloudinary deletion skipped or failed:', cloudinaryErr.message);
      }
    }

    await Movie.deleteOne({ id });
    logNotification(`Movie deleted: ${id}`);
    res.json({ success: true, message: `✅ Post '${id}' Deleted.` });
  } catch (e) {
    console.error('❌ Failed to delete movie/poster:', e);
    res.status(500).json({ success: false, error: '❌ Internal server error.' });
  }
};
