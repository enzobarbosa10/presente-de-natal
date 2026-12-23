import { remoteImageRepository, remoteMemoriesRepository } from "./remote-repository";
import type { ImageRepository, MemoriesRepository } from "./repository";

/** Ponto único de escolha da implementação de persistência. */
export const memoriesRepository: MemoriesRepository = remoteMemoriesRepository;
export const imageRepository: ImageRepository = remoteImageRepository;

export type { ImageRepository, MemoriesRepository } from "./repository";
export { publishDraft, PublishValidationError } from "./publish";
export { primeImages } from "./image-cache";
