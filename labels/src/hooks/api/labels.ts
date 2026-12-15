import { useMemo } from 'react'
import {
  createLabelCall,
  deleteLabelCall,
  deleteLabelMediaCall,
  getLabelCall,
  updateLabelCall,
  type LabelCreate,
  type LabelUpdate,
} from '@emporix/api-calls/next'
import { useDashboardContext } from '../../context/Dashboard.context'
import type { Label } from '../../models/Label.model'

/** The image name the label service's media endpoint takes: the URL's last segment. */
const toImageName = (imageUrl: string) =>
  imageUrl.substring(imageUrl.lastIndexOf('/') + 1)

/**
 * Label calls bound to the host tenant. Writes go without Content-Language,
 * as before. The table's list call stays local (`api/labels.ts`).
 */
export const useLabelsApi = () => {
  const { tenant } = useDashboardContext()

  return useMemo(() => {
    const options = { tenant }
    const deleteLabel = (label: Label) =>
      deleteLabelCall(label.id as string, options)

    return {
      getLabel: (id: string) => getLabelCall(id, options) as Promise<Label>,
      createLabel: (label: Label) =>
        createLabelCall(label as LabelCreate, options) as Promise<Label>,
      /** `label` carries its id and the loaded mixins: PUT replaces them. */
      updateLabel: (label: Label) =>
        updateLabelCall(
          label.id as string,
          label as LabelUpdate,
          options
        ) as Promise<Label>,
      /**
       * Deletes a label together with its Cloudinary image. Mirrors the MD
       * behaviour: when removing the image fails, the label is still deleted.
       */
      deleteLabelWithImage: async (label: Label): Promise<void> => {
        try {
          if (label.image) {
            await deleteLabelMediaCall(toImageName(label.image), options)
          }
          await deleteLabel(label)
        } catch (error) {
          console.error(error)
          console.warn(
            'there was a problem deleting label or its image from cloudinary: ',
            label.image,
            '  retrying...'
          )
          await deleteLabel(label)
        }
      },
    }
  }, [tenant])
}
