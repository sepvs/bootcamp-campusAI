/**
 * Composition root: el ÚNICO lugar donde se instancian repositorios y
 * servicios y se conectan entre sí. Los dominios nunca se importan entre
 * ellos; reciben sus dependencias por constructor desde aquí.
 */
import { createRequestHandler } from './core/http.js';
import { createLogger } from './core/logger.js';
import { Router } from './core/router.js';
import { hashPassword, verifyPassword } from './database/password.js';

import { AdminRepository } from './domains/admin/repository.js';
import { registerAdminRoutes } from './domains/admin/router.js';
import { AdminService } from './domains/admin/service.js';
import { AuthRepository } from './domains/auth/repository.js';
import { registerAuthRoutes } from './domains/auth/router.js';
import { AuthService } from './domains/auth/service.js';
import { CertificateRepository } from './domains/certificates/repository.js';
import { registerCertificateRoutes } from './domains/certificates/router.js';
import { CertificateService } from './domains/certificates/service.js';
import { ContentRepository } from './domains/content/repository.js';
import { registerContentRoutes } from './domains/content/router.js';
import { ContentService } from './domains/content/service.js';
import { CourseRepository } from './domains/courses/repository.js';
import { registerCourseRoutes } from './domains/courses/router.js';
import { CourseService } from './domains/courses/service.js';
import { DiscussionRepository } from './domains/discussions/repository.js';
import { registerDiscussionRoutes } from './domains/discussions/router.js';
import { DiscussionService } from './domains/discussions/service.js';
import { LearningRepository } from './domains/learning/repository.js';
import { registerLearningRoutes } from './domains/learning/router.js';
import { LearningService } from './domains/learning/service.js';
import { ProgressRepository } from './domains/progress/repository.js';
import { ProgressService } from './domains/progress/service.js';
import { ResponsibilityRepository } from './domains/responsibilities/repository.js';
import { registerResponsibilityRoutes } from './domains/responsibilities/router.js';
import { ResponsibilityService } from './domains/responsibilities/service.js';
import { ReviewRepository } from './domains/reviews/repository.js';
import { registerReviewRoutes } from './domains/reviews/router.js';
import { ReviewService } from './domains/reviews/service.js';

/**
 * @param {{db: import('node:sqlite').DatabaseSync, config: ReturnType<import('./config.js').loadConfig>, logger?: object}} deps
 */
export function createApp({ db, config, logger = createLogger(config.logLevel) }) {
  // ---- servicios (orden = orden de dependencias) ----
  const progressService = new ProgressService(new ProgressRepository(db));
  const certificateService = new CertificateService(new CertificateRepository(db), progressService);
  const courseService = new CourseService(new CourseRepository(db), progressService);
  const services = {
    authService: new AuthService(new AuthRepository(db), { sessionDays: config.sessionDays, hashPassword, verifyPassword }),
    progressService,
    certificateService,
    courseService,
    learningService: new LearningService(new LearningRepository(db), {
      courseService, progressService, certificateService, passScore: config.quizPassScore,
    }),
    contentService: new ContentService(new ContentRepository(db), { courseService, certificateService }),
    responsibilityService: new ResponsibilityService(new ResponsibilityRepository(db), { courseService, progressService, certificateService }),
    discussionService: new DiscussionService(new DiscussionRepository(db), courseService),
    reviewService: new ReviewService(new ReviewRepository(db), { courseService, progressService }),
    adminService: new AdminService(new AdminRepository(db)),
  };

  // ---- rutas ----
  const router = new Router();
  registerAuthRoutes(router, services);
  registerCourseRoutes(router, services);
  registerLearningRoutes(router, services);
  registerContentRoutes(router, services);
  registerResponsibilityRoutes(router, services);
  registerCertificateRoutes(router, services);
  registerDiscussionRoutes(router, services);
  registerReviewRoutes(router, services);
  registerAdminRoutes(router, services);

  const handle = createRequestHandler({
    router,
    resolveUser: (token) => services.authService.userFromToken(token),
    publicDir: config.publicDir,
    logger,
  });

  return { handle, router, services, logger };
}
