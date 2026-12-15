/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import {
  createLabelCall,
  deleteLabelCall,
  deleteLabelMediaCall,
  getLabelCall,
  updateLabelCall,
} from '@emporix/api-calls/next'
import type { Label } from '../../models/Label.model'
import { useLabelsApi } from './labels'

const dashboard = vi.hoisted(() => ({ tenant: '' }))

vi.mock('../../context/Dashboard.context', () => ({
  useDashboardContext: () => ({ tenant: dashboard.tenant }),
}))

vi.mock('@emporix/api-calls/next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@emporix/api-calls/next')>()),
  createLabelCall: vi.fn(),
  deleteLabelCall: vi.fn(),
  deleteLabelMediaCall: vi.fn(),
  getLabelCall: vi.fn(),
  updateLabelCall: vi.fn(),
}))

const renderApi = (tenant: string) => {
  dashboard.tenant = tenant
  return renderHook(() => useLabelsApi()).result.current
}

const options = { tenant: 'tenant-a' }

const label: Label = {
  id: 'sale',
  name: 'Sale',
  image: 'https://res.cloudinary.test/labels/sale.png',
}

describe('useLabelsApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('reads, creates and updates a label for the host tenant', async () => {
    const api = renderApi('tenant-a')

    await api.getLabel('sale')
    await api.createLabel({ name: 'New', description: '' })
    await api.updateLabel({ ...label, name: 'Sale 2' })

    expect(getLabelCall).toHaveBeenCalledWith('sale', options)
    expect(createLabelCall).toHaveBeenCalledWith(
      { name: 'New', description: '' },
      options
    )
    // PUT replaces the mixins, so the loaded ones go back with the edit.
    expect(updateLabelCall).toHaveBeenCalledWith(
      'sale',
      { ...label, name: 'Sale 2' },
      options
    )
  })
})

describe('useLabelsApi deleteLabelWithImage', () => {
  beforeEach(() => {
    vi.mocked(deleteLabelCall).mockResolvedValue(undefined)
    vi.mocked(deleteLabelMediaCall).mockResolvedValue(undefined)
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.clearAllMocks()
    vi.restoreAllMocks()
  })

  it('removes the Cloudinary image by its name before deleting the label', async () => {
    await renderApi('tenant-a').deleteLabelWithImage(label)

    expect(deleteLabelMediaCall).toHaveBeenCalledWith('sale.png', options)
    expect(deleteLabelCall).toHaveBeenCalledOnce()
    expect(deleteLabelCall).toHaveBeenCalledWith('sale', options)
    expect(
      vi.mocked(deleteLabelMediaCall).mock.invocationCallOrder[0]
    ).toBeLessThan(vi.mocked(deleteLabelCall).mock.invocationCallOrder[0])
  })

  it('only deletes the label when it has no image', async () => {
    await renderApi('tenant-a').deleteLabelWithImage({
      ...label,
      image: undefined,
    })

    expect(deleteLabelMediaCall).not.toHaveBeenCalled()
    expect(deleteLabelCall).toHaveBeenCalledOnce()
  })

  it('still deletes the label when removing the image fails', async () => {
    vi.mocked(deleteLabelMediaCall).mockRejectedValue(
      new Error('cloudinary down')
    )

    await renderApi('tenant-a').deleteLabelWithImage(label)

    expect(deleteLabelCall).toHaveBeenCalledOnce()
    expect(deleteLabelCall).toHaveBeenCalledWith('sale', options)
  })

  it('rejects when deleting the label keeps failing', async () => {
    vi.mocked(deleteLabelCall).mockRejectedValue(new Error('api down'))

    await expect(
      renderApi('tenant-a').deleteLabelWithImage(label)
    ).rejects.toThrow('api down')
    expect(deleteLabelCall).toHaveBeenCalledTimes(2)
  })
})
