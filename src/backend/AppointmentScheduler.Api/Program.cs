using System.Reflection;
using System.IO;
using System.Text;
using AppointmentScheduler.Api.Security;
using AppointmentScheduler.Api.Stores;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;

const string AngularCorsPolicy = "AngularClient";

var builder = WebApplication.CreateBuilder(args);

// Add services to the container.

builder.Services.AddControllers()
    // Accept both "Medical" and 0 for AppointmentCategory / AppointmentStatus.
    // Numbers keep working (back-compat with the .http file); names fix the 400s.
    .AddJsonOptions(o => o.JsonSerializerOptions.Converters.Add(
        new System.Text.Json.Serialization.JsonStringEnumConverter()));
builder.Services.AddOpenApi();

// Register Swagger/OpenAPI generators so all controller endpoints are documented
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c =>
{
    // Include XML comments from this assembly (requires GenerateDocumentationFile in the project file)
    var xmlFile = $"{Assembly.GetExecutingAssembly().GetName().Name}.xml";
    var xmlPath = Path.Combine(AppContext.BaseDirectory, xmlFile);
    if (File.Exists(xmlPath))
    {
        c.IncludeXmlComments(xmlPath);
    }
});

// MongoDB settings bind from the "MongoDb" section, with env-var override:
//   MongoDb__ConnectionString=mongodb+srv://...   (double underscore = section separator)
// Order of precedence: env var > User Secrets > appsettings.Development.json > appsettings.json.
// NOTE: ASP.NET Core maps BOTH "MongoDb:ConnectionString" and "MongoDb__ConnectionString"
// env vars onto this section automatically. We also accept the ALL-CAPS legacy name
// MONGODB__CONNECTIONSTRING explicitly for backwards compat with older scripts/docs.
builder.Services.Configure<AppointmentScheduler.Api.Data.MongoDbSettings>(
    builder.Configuration.GetSection(AppointmentScheduler.Api.Data.MongoDbSettings.SectionName));

var mongoConnectionString = builder.Configuration.GetValue<string>("MongoDb:ConnectionString")
    ?? Environment.GetEnvironmentVariable("MongoDb__ConnectionString")
    ?? Environment.GetEnvironmentVariable("MONGODB__CONNECTIONSTRING");

if (!string.IsNullOrWhiteSpace(mongoConnectionString))
{
    // Atlas path: single shared client/database + Mongo-backed stores.
    builder.Services.AddSingleton<AppointmentScheduler.Api.Data.MongoDbContext>();
    builder.Services.AddSingleton<AppointmentScheduler.Api.Stores.IAppointmentStore, AppointmentScheduler.Api.Stores.MongoAppointmentStore>();
    builder.Services.AddSingleton<AppointmentScheduler.Api.Stores.IProviderStore, AppointmentScheduler.Api.Stores.MongoProviderStore>();
    builder.Services.AddSingleton<AppointmentScheduler.Api.Stores.IProviderRequestStore, AppointmentScheduler.Api.Stores.MongoProviderRequestStore>();
    builder.Services.AddSingleton<AppointmentScheduler.Api.Stores.IUserStore, AppointmentScheduler.Api.Stores.MongoUserStore>();
    builder.Services.AddSingleton<AppointmentScheduler.Api.Stores.INotificationStore, AppointmentScheduler.Api.Stores.MongoNotificationStore>();
    builder.Services.AddSingleton<IAppointmentTypeStore, MongoAppointmentTypeStore>();
    builder.Services.AddSingleton<ILocationStore, MongoLocationStore>();
    builder.Services.AddSingleton<INotificationPreferencesStore, NotificationPreferencesStore>();
    builder.Services.AddSingleton<AppointmentScheduler.Api.Services.INotificationService, AppointmentScheduler.Api.Services.NotificationService>();
    builder.Services.AddSingleton<IActivityStore, InMemoryActivityStore>();
    builder.Services.AddSingleton<IAppointmentAuditStore, MongoAppointmentAuditStore>();
}
else
{
    // Local default: in-memory stores so the frontend can integrate with no secrets.
    // They are singletons so data survives across requests while the API runs.
    builder.Services.AddSingleton<AppointmentScheduler.Api.Stores.IAppointmentStore, AppointmentScheduler.Api.Stores.InMemoryAppointmentStore>();
    builder.Services.AddSingleton<AppointmentScheduler.Api.Stores.IProviderStore, AppointmentScheduler.Api.Stores.InMemoryProviderStore>();
    builder.Services.AddSingleton<AppointmentScheduler.Api.Stores.IProviderRequestStore, AppointmentScheduler.Api.Stores.InMemoryProviderRequestStore>();
    builder.Services.AddSingleton<AppointmentScheduler.Api.Stores.IUserStore, AppointmentScheduler.Api.Stores.InMemoryUserStore>();
    builder.Services.AddSingleton<AppointmentScheduler.Api.Stores.INotificationStore, AppointmentScheduler.Api.Stores.InMemoryNotificationStore>();
    builder.Services.AddSingleton<IAppointmentTypeStore, InMemoryAppointmentTypeStore>();
    builder.Services.AddSingleton<ILocationStore, InMemoryLocationStore>();
    builder.Services.AddSingleton<INotificationPreferencesStore, InMemoryNotificationPreferencesStore>();
    builder.Services.AddSingleton<AppointmentScheduler.Api.Services.INotificationService, AppointmentScheduler.Api.Services.NotificationService>();
    builder.Services.AddSingleton<IActivityStore, InMemoryActivityStore>();
    builder.Services.AddSingleton<IAppointmentAuditStore, InMemoryAppointmentAuditStore>();
}

// The Angular dev server (http://localhost:4200) is a different origin than the API, so browser
// requests that do not go through the `ng serve` proxy need an explicit CORS entry. Origins are
// configurable so each environment can list its own frontend URLs ("Cors:AllowedOrigins").
var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? [];

builder.Services.AddCors(options =>
    options.AddPolicy(AngularCorsPolicy, policy => policy
        .WithOrigins(allowedOrigins)
        .AllowAnyHeader()
        .AllowAnyMethod()));

var jwtOptions = builder.Configuration.GetSection(JwtOptions.SectionName).Get<JwtOptions>() ?? new JwtOptions();
jwtOptions.SigningKey = builder.Configuration["Jwt:SigningKey"]
    ?? Environment.GetEnvironmentVariable("JWT_SIGNING_KEY")
    ?? jwtOptions.SigningKey;

if (string.IsNullOrWhiteSpace(jwtOptions.SigningKey) && builder.Environment.IsDevelopment())
{
    jwtOptions.SigningKey = "BAAAM-development-signing-key-change-before-production";
}

if (Encoding.UTF8.GetByteCount(jwtOptions.SigningKey) < 32)
{
    throw new InvalidOperationException("JWT signing key must be at least 32 bytes. Set Jwt:SigningKey or JWT_SIGNING_KEY.");
}

builder.Services.Configure<JwtOptions>(options =>
{
    options.Issuer = jwtOptions.Issuer;
    options.Audience = jwtOptions.Audience;
    options.SigningKey = jwtOptions.SigningKey;
    options.ExpirationMinutes = jwtOptions.ExpirationMinutes;
});
builder.Services.AddSingleton<PasswordHasher>();
builder.Services.AddSingleton<JwtTokenService>();
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.Events = new JwtBearerEvents
        {
            // Recheck account status on authenticated requests so existing tokens
            // stop granting access after deactivation.
            OnTokenValidated = context =>
            {
                var userId = context.Principal?
                    .FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?
                    .Value;

                var userStore = context.HttpContext.RequestServices
                    .GetRequiredService<AppointmentScheduler.Api.Stores.IUserStore>();

                var user = string.IsNullOrWhiteSpace(userId)
                    ? null
                    : userStore.GetById(userId);

                if (user is null || !user.IsActive)
                {
                    context.Fail("This account is no longer active.");
                }

                return Task.CompletedTask;
            }
        };

        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidIssuer = jwtOptions.Issuer,
            ValidateAudience = true,
            ValidAudience = jwtOptions.Audience,
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtOptions.SigningKey)),
            ValidateLifetime = true,
            ClockSkew = TimeSpan.FromMinutes(1)
        };
    });

builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<AppointmentScheduler.Api.Auth.ICurrentUser, AppointmentScheduler.Api.Auth.DevCurrentUser>();

builder.Services.AddSingleton<AppointmentScheduler.Api.Stores.AccountModeWorkflow>();

var app = builder.Build();

// Global safety net: a Mongo outage must surface as 503 with NO stack trace,
// not a 500 + DeveloperExceptionPage dump. Read-only BAAAM writes surface as
// 405. Controllers stay clean; this is the single place these are translated.
app.Use(async (context, next) =>
{
    try
    {
        await next();
    }
    catch (Exception ex) when (
        ex is MongoDB.Driver.MongoException or TimeoutException or NotSupportedException)
    {
        var readOnly = ex is NotSupportedException;
        context.Response.StatusCode = readOnly
            ? StatusCodes.Status405MethodNotAllowed
            : StatusCodes.Status503ServiceUnavailable;
        context.Response.ContentType = "application/json";
        await context.Response.WriteAsJsonAsync(new
        {
            status = readOnly ? "read-only" : "unhealthy",
            store = "mongodb",
            error = readOnly
                ? "BAAAM collections are read-only from this API. Writes are disabled to protect team data."
                : "Database unavailable. Check the connection string, IP access list, and network, then retry."
        });
    }
});

// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
    app.UseSwagger();
    app.UseSwaggerUI(options =>
    {
        options.SwaggerEndpoint("/swagger/v1/swagger.json", "AppointmentScheduler API v1");
        options.RoutePrefix = "swagger"; // UI at /swagger
    });
}

// Simple backend DB viewer (like Swagger UI but for data): static page at /db
// that calls the live /api/dbhealth + /api/appointments endpoints. Real data only.
// NOTE: Do NOT add app.MapGet("/db", ...) with a redirect — ASP.NET Core normalizes
// trailing slashes and /db/ would redirect to itself forever (ERR_TOO_MANY_REDIRECTS).
// UseStaticFiles() serves /db/index.html for /db/, and MapFallbackToFile serves it
// for /db and any non-file /db/* path.
app.UseStaticFiles();
app.MapFallbackToFile("/db/{*path:nonfile}", "db/index.html");

app.UseCors(AngularCorsPolicy);

app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

app.Run();
