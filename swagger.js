import swaggerJsdoc from 'swagger-jsdoc';
import swaggerUi from 'swagger-ui-express';

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'FoodRescue API',
      version: '1.0.0',
      description: 'API documentation for the FoodRescue application',
      contact: {
        name: 'FoodRescue Team',
        email: 'support@foodrescue.local'
      }
    },
    servers: [
      {
        url: 'http://localhost:8080/api',
        description: 'Development server'
      },
      {
        url: 'https://your-production-url.com/api',
        description: 'Production server'
      }
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT'
        }
      },
      schemas: {
        User: {
          type: 'object',
          properties: {
            email: {
              type: 'string',
              format: 'email',
              description: 'User email address'
            },
            role: {
              type: 'string',
              enum: ['restaurant', 'organization'],
              description: 'User role'
            },
            name: {
              type: 'string',
              description: 'User name'
            },
            contact_details: {
              type: 'string',
              description: 'User contact details'
            }
          }
        },
        Food: {
          type: 'object',
          properties: {
            id: {
              type: 'integer',
              description: 'Food item ID'
            },
            restaurant_email: {
              type: 'string',
              format: 'email',
              description: 'Email of the restaurant that posted the food'
            },
            title: {
              type: 'string',
              description: 'Food title'
            },
            description: {
              type: 'string',
              description: 'Food description'
            },
            quantity: {
              type: 'string',
              description: 'Quantity of food'
            },
            location: {
              type: 'string',
              description: 'Pickup location'
            },
            contact_details: {
              type: 'string',
              description: 'Contact details for pickup'
            },
            claimed: {
              type: 'boolean',
              description: 'Whether the food has been claimed'
            },
            claimed_by: {
              type: 'string',
              format: 'email',
              description: 'Email of the organization that claimed the food'
            },
            claimed_at: {
              type: 'string',
              format: 'date-time',
              description: 'When the food was claimed'
            },
            created_at: {
              type: 'string',
              format: 'date-time',
              description: 'When the food was posted'
            }
          }
        },
        Error: {
          type: 'object',
          properties: {
            error: {
              type: 'string',
              description: 'Error message'
            },
            details: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  field: {
                    type: 'string'
                  },
                  message: {
                    type: 'string'
                  }
                }
              }
            }
          }
        }
      }
    },
    security: [
      {
        bearerAuth: []
      }
    ]
  },
  apis: ['./routes/*.js', './src/docs/*.js'] // Paths to files containing OpenAPI definitions
};

const specs = swaggerJsdoc(options);

export { specs, swaggerUi };