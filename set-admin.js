import admin from 'firebase-admin';

// మీ సర్వీస్ అకౌంట్ క్రెడెన్షియల్స్ లేదా Vercel env వేరియబుల్స్ ఉపయోగించి ఇనిషియలైజ్ చేయడం
if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
    }),
  });
}

async function setAdminClaim() {
  try {
    const email = 'admin@alxbharat.com';
    
    // 1. ఈమెయిల్ ద్వారా యూజర్ UID ని కనుగొనడం
    const userRecord = await admin.auth().getUserByEmail(email);
    
    // 2. Custom Claim సెట్ చేయడం (admin: true)
    await admin.auth().setCustomUserClaims(userRecord.uid, { admin: true });
    
    console.log(`Success! Custom claim { admin: true } successfully set for ${email} (UID: ${userRecord.uid})`);
    process.exit(0);
  } catch (error) {
    console.error('Error setting custom claim:', error);
    process.exit(1);
  }
}

setAdminClaim();
