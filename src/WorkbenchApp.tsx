import { RouterProvider } from 'react-router-dom'
import AuthGate from '@/cloud/AuthGate'
import { router } from '@/router'
import PreferencesGate from '@/features/preferences/PreferencesGate'

export default function WorkbenchApp() {
  return (
    <AuthGate>
      <PreferencesGate>
        <RouterProvider router={router} />
      </PreferencesGate>
    </AuthGate>
  )
}
