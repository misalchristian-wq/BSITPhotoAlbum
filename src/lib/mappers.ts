import type { Photo, PhotoTag, CircleTag } from "@prisma/client";
import type { PhotoDTO, PhotoStatus, PhotoType } from "./types";

type PhotoWithTags = Photo & {
  tags: (PhotoTag & { tag: CircleTag })[];
};

export function toPhotoDTO(photo: PhotoWithTags): PhotoDTO {
  return {
    id: photo.id,
    type: photo.type as PhotoType,
    status: photo.status as PhotoStatus,
    imageUrl: photo.imageUrl,
    personName: photo.personName,
    caption: photo.caption,
    takenAt: photo.takenAt,
    rotation: photo.rotation,
    tapeStyle: photo.tapeStyle,
    rejectionReason: photo.rejectionReason,
    createdAt: photo.createdAt.toISOString(),
    reviewedAt: photo.reviewedAt ? photo.reviewedAt.toISOString() : null,
    tags: photo.tags.map((pt) => ({
      id: pt.tag.id,
      slug: pt.tag.slug,
      label: pt.tag.label,
      isCurated: pt.tag.isCurated,
    })),
  };
}
