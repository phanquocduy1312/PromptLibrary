require('dotenv').config();
const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const User = require('../models/User');

passport.serializeUser((user, done) => {
  done(null, user.id);
});

passport.deserializeUser(async (id, done) => {
  try {
    const user = await User.findById(id);
    done(null, user);
  } catch (error) {
    done(error, null);
  }
});

// Google OAuth Strategy
passport.use(
  new GoogleStrategy(
    {
      clientID: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      callbackURL: process.env.GOOGLE_CALLBACK_URL,
      scope: ['profile', 'email']
    },
    async (accessToken, refreshToken, profile, done) => {
      try {
        // Check if user already exists
        let user = await User.findOne({ googleId: profile.id });

        if (user) {
          // User exists, return user
          return done(null, user);
        }

        // Check if email already exists (user registered with email/password)
        const email = profile.emails && profile.emails[0] ? profile.emails[0].value : null;
        
        if (email) {
          user = await User.findOne({ email: email.toLowerCase() });
          
          if (user) {
            // Link Google account to existing user
            user.googleId = profile.id;
            await user.save();
            return done(null, user);
          }
        }

        // Create new user
        const displayName = profile.displayName || profile.name?.givenName || 'User';
        const avatar = profile.photos && profile.photos[0] ? profile.photos[0].value : null;

        // Generate unique username from email or Google ID
        let username = email 
          ? email.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '')
          : `user${profile.id.substring(0, 8)}`;
        
        let usernameExists = await User.findOne({ username });
        let counter = 1;
        
        while (usernameExists) {
          username = email 
            ? `${email.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '')}${counter}`
            : `user${profile.id.substring(0, 8)}${counter}`;
          usernameExists = await User.findOne({ username });
          counter++;
        }

        user = new User({
          googleId: profile.id,
          username: username,
          email: email ? email.toLowerCase() : null,
          displayName: displayName,
          avatar: avatar || `https://api.dicebear.com/7.x/notionists/svg?seed=${username}&backgroundColor=e9e9e9`,
          password: Math.random().toString(36).slice(-8) + Math.random().toString(36).slice(-8), // Random password for Google users
          onboardingCompleted: false
        });

        await user.save();
        done(null, user);
      } catch (error) {
        console.error('Google OAuth error:', error);
        done(error, null);
      }
    }
  )
);

module.exports = passport;
