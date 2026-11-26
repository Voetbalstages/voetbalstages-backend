import { Schema, model, type InferSchemaType } from 'mongoose'
import { legacy } from './shared.js'

// Mirror of voetbalstages/models/organization.js
const organizationSchema = new Schema(
  {
    name: String,
    path: { type: String, required: true },
    mollieProfileId: { type: String, required: true },
    // Only the old shop reads this: the terms now live in the website's CMS.
    terms: { type: String, default: '' }
  },
  { ...legacy }
)

export type Organization = InferSchemaType<typeof organizationSchema>
export const Organizations = model('organizations', organizationSchema)
