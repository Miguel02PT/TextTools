import { getApp, getApps, initializeApp } from 'firebase/app'
import { getAuth } from 'firebase/auth'
import { getFirestore } from 'firebase/firestore'

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}

export const isFirebaseConfigured = Object.values(firebaseConfig).every(
  (value) => typeof value === 'string' && value.trim().length > 0,
)

export function getFirebaseClient() {
  if (!isFirebaseConfigured) {
    throw new Error('Firebase is not configured for this deployment.')
  }

  const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig)
  return {
    auth: getAuth(app),
    database: getFirestore(app),
  }
}
