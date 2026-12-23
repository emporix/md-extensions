// The api-calls group types lack this field, so its types live here until the package has them.

export type RestrictionComparison = 'CURRENT_USER' | 'THIS_GROUP'

export type RestrictionCondition =
  | { field: string; in: string[] }
  | { field: string; is: RestrictionComparison }

export interface RestrictionAlternative {
  allOf: RestrictionCondition[]
}

/** Which instances of one custom instance type the group's members see. */
export interface CustomInstanceRestriction {
  type: string
  anyOf: RestrictionAlternative[]
}
