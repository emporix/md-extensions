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

/**
 * Body for saving one mixin tab: the loaded label with that mixin replaced as
 * a whole and its schema URL set. The label service replaces `mixins` /
 * `metadata.mixins` on PUT, so a field cleared in the tab is gone after the
 * save, while every other mixin (the AI provenance one included) and every
 * other field go back as loaded.
 */
export const toLabelMixinPayload = (
  loaded: Label,
  key: string,
  value: Mixins,
  schemaUrl: string
): Label => ({
  ...loaded,
  mixins: { ...loaded.mixins, [key]: value },
  metadata: {
    ...loaded.metadata,
    mixins: { ...loaded.metadata?.mixins, [key]: schemaUrl },
  } as LabelMetaData,
})
