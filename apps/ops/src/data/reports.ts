export type ReportStatus = 'Pending' | 'Investigating' | 'Resolved'
export type IssueType = 'damaged' | 'obscured' | 'missing' | 'incorrect'
export type ReportPriority = 'Cao' | 'Vá»«a' | 'Tháº¥p'

export interface SignReportItem {
  id: string
  signCode: string
  signName: string
  issueType: IssueType
  priority: ReportPriority
  location: string
  reporter: {
    name: string
    initials: string
    avatarBg: string
    phone?: string
  }
  dateSubmitted: string
  status: ReportStatus
  description: string
  photoUrl: string
  assignedStaff?: string
  resolvedDate?: string
}

