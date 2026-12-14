export type PhotoType = "SOLO" | "GROUFIE";
export type PhotoStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface CircleTagDTO {
  id: string;
  slug: string;
  label: string;
  isCurated: boolean;
  sortOrder: number;
  photoCount: number;
}

export interface PhotoDTO {
  id: string;
  type: PhotoType;
  status: PhotoStatus;
  imageUrl: string;
  personName: string;
  caption: string;
  takenAt: string | null;
  rotation: number;
  tapeStyle: string;
  rejectionReason: string | null;
  createdAt: string;
  reviewedAt: string | null;
  tags: {
    id: string;
    slug: string;
    label: string;
    isCurated: boolean;
  }[];
}

export interface SubmissionStatusDTO {
  id: string;
  token: string;
  personName: string;
  caption: string;
  imageUrl: string;
  status: PhotoStatus;
  rejectionReason: string | null;
  createdAt: string;
  reviewedAt: string | null;
}
