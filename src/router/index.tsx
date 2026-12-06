import { createBrowserRouter, Navigate } from 'react-router-dom'
import CloudRuntime from '@/cloud/CloudRuntime'
import PersistenceGate from '@/editor/persistence/PersistenceGate'
import MainLayout from '@/layouts/MainLayout'
import { lazyWithRetry } from '@/utils/lazyWithRetry'

const Dashboard = lazyWithRetry(() => import('@/pages/Dashboard'))
const EmailAssistant = lazyWithRetry(() => import('@/pages/EmailAssistant'))
const EcommerceSuite = lazyWithRetry(() => import('@/pages/EcommerceSuite'))
const ImageWorkstation = lazyWithRetry(() => import('@/pages/ImageWorkstation'))
const Toolbox = lazyWithRetry(() => import('@/pages/Toolbox'))
const CanvasProjectRoute = lazyWithRetry(() => import('@/features/dashboard/CanvasProjectRoute'))
const Assets = lazyWithRetry(() => import('@/pages/Assets'))
const Help = lazyWithRetry(() => import('@/pages/Help'))

export const router = createBrowserRouter([
  {
    path: '/',
    element: <PersistenceGate><CloudRuntime /><MainLayout /></PersistenceGate>,
    children: [
      { index: true, element: <Navigate to="/dashboard" replace /> },
      { path: 'dashboard', element: <Dashboard /> },
      { path: 'email', element: <EmailAssistant /> },
      { path: 'ecommerce', element: <EcommerceSuite /> },
      { path: 'ecommerce/:id', element: <EcommerceSuite /> },
      {
        path: 'image-workstation',
        children: [
          { index: true, element: <Navigate to="smart-edit" replace /> },
          { path: ':tool', element: <ImageWorkstation /> },
        ],
      },
      {
        path: 'toolbox',
        children: [
          { index: true, element: <Navigate to="bg-remove" replace /> },
          { path: ':tool', element: <Toolbox /> },
        ],
      },
      {
        path: 'canvas',
        children: [
          { index: true, element: <Navigate to="text-to-image" replace /> },
          { path: ':mode', element: <CanvasProjectRoute /> },
        ],
      },
      { path: 'assets', element: <Assets /> },
      {
        path: 'help',
        children: [
          { index: true, element: <Navigate to="quickstart" replace /> },
          { path: ':article', element: <Help /> },
        ],
      },
    ],
  },
])
