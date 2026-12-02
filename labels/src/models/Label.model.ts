import type { Mixins } from './Mixins.model'

export enum OverlayPositions {
  NONE,
  TOP_LEFT,
  TOP_RIGHT,
  BOTTOM_LEFT,
  BOTTOM_RIGHT,
}

// Mirrors @emporix/api-calls' Label metadata shape (fields are required
// there), so labels can be passed straight into its call signatures.
interface LabelMetaData {
  createdAt: string
  modifiedAt: string
  version: number
  /** Mixin schema URLs by name (required there); saves send them back as loaded. */
  mixins: object
}

export interface Label {
  id: string
  cloudinaryUrl?: string
  description?: string
  image?: string
  name: string
  metadata?: LabelMetaData
  overlay?: { position: OverlayPositions }
  /** Mixin values by name; saves send them back as loaded. */
  mixins?: Mixins
}

/** Fields editable on the Label details form. */
export interface LabelFormFields {
  name: string
  description: string
  overlay: { position?: OverlayPositions }
}

export const createLabelForm = (label?: Partial<Label>): LabelFormFields => ({
  name: label?.name ?? '',
  description: label?.description ?? '',
  overlay: { position: label?.overlay?.position },
})

/**
 * Body for create and update: the loaded label with the form values on top.
 * An unset overlay position is sent as `{}`, like the MD form did. The label
 * service replaces `mixins` / `metadata.mixins` on PUT, so the loaded ones must
 * travel along unchanged (the form has no mixin editor).
 */
export const toLabelPayload = (
  loaded: Label | undefined,
  data: LabelFormFields
): Label => ({ ...loaded, ...data }) as Label
