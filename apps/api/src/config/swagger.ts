import swaggerJsdoc from 'swagger-jsdoc';
import { env } from './env.js';

const options: swaggerJsdoc.Options = {
  definition: {
    openapi: '3.0.3',
    info: {
      title: 'LMS & Online Examination Platform API',
      version: '1.0.0',
      description:
        'REST API for the database-driven LMS, Online Test Series, CMS, Payment, and Admin Platform.',
    },
    servers: [
      {
        url: `${env.API_URL}/api/v1`,
        description: `${env.NODE_ENV} API v1`,
      },
    ],
    components: {
      securitySchemes: {
        cookieAuth: {
          type: 'apiKey',
          in: 'cookie',
          name: 'lms_access_token',
        },
      },
    },
  },
  apis: ['./src/routes/**/*.ts'],
};

export const swaggerSpec = swaggerJsdoc(options);
