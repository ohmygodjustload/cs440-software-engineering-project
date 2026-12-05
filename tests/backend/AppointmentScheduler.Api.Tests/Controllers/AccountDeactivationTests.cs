using System.Security.Claims;
using AppointmentScheduler.Api.Controllers;
using AppointmentScheduler.Api.Data;
using AppointmentScheduler.Api.Models;
using AppointmentScheduler.Api.Services;
using AppointmentScheduler.Api.Stores;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

namespace AppointmentScheduler.Api.Tests.Controllers;

public class AccountDeactivationTests
{
    private sealed class Setup : IDisposable
    {
        public InMemoryUserStore Users { get; } = new();
        public InMemoryAppointmentStore Appointments { get; } = new();
        public InMemoryNotificationStore Notifications { get; } = new();
        public InMemoryAppointmentAuditStore Audit { get; } = new();

        public User Admin { get; }
        public User Client { get; }
        public User Provider { get; }
        public AccountDeactivationController Controller { get; }

        private readonly ServiceProvider services =
            new ServiceCollection().BuildServiceProvider();

        public Setup()
        {
            Admin = Users.Add(new User
            {
                Username = "test-admin",
                FirstName = "Test",
                LastName = "Admin",
                IsAdmin = true,
                IsActive = true
            });

            Client = Users.Add(new User
            {
                Username = "test-client",
                FirstName = "Jane",
                LastName = "Doe",
                IsClient = true,
                IsActive = true
            });

            Provider = Users.Add(new User
            {
                Username = "test-provider",
                FirstName = "Lisa",
                LastName = "Brown",
                IsServiceProvider = true,
                IsActive = true
            });

            var activity = new InMemoryActivityStore();

            Controller = new AccountDeactivationController(
                Users,
                Appointments,
                activity,
                Audit,
                new NotificationService(Notifications, Users, activity),
                Notifications,
                services,
                Options.Create(new MongoDbSettings()));

            Controller.ControllerContext = new ControllerContext
            {
                HttpContext = new DefaultHttpContext
                {
                    User = new ClaimsPrincipal(new ClaimsIdentity(
                        new[]
                        {
                            new Claim(ClaimTypes.NameIdentifier, Admin.Id),
                            new Claim(ClaimTypes.Role, "Admin")
                        },
                        "Test"))
                }
            };
        }

        public Appointment Booking(int daysFromNow)
        {
            var start = DateTimeOffset.UtcNow.AddDays(daysFromNow);

            return Appointments.Add(new Appointment
            {
                Title = "Test appointment",
                Category = AppointmentCategory.Medical,
                ProviderId = Provider.Id,
                ProviderName = "Lisa Brown",
                UserId = Client.Id,
                StartDateTime = start,
                EndDateTime = start.AddHours(1),
                Location = "Test clinic",
                Notes = "Private client note",
                Status = AppointmentStatus.Booked
            });
        }

        public void Dispose() => services.Dispose();
    }

    [Fact]
    public void Deactivate_MakesAccountInactive_AndRetainsUser()
    {
        using var setup = new Setup();

        var result = setup.Controller.Deactivate(setup.Client.Id);

        Assert.IsType<OkObjectResult>(result);

        var retained = setup.Users.GetById(setup.Client.Id);
        Assert.NotNull(retained);
        Assert.False(retained.IsActive);
        Assert.Equal("test-client", retained.Username);
    }

    [Fact]
    public void Deactivate_ReopensFutureSlot_AndPreservesOriginalBooking()
    {
        using var setup = new Setup();
        var original = setup.Booking(2);
        var start = original.StartDateTime;
        var end = original.EndDateTime;

        Assert.IsType<OkObjectResult>(
            setup.Controller.Deactivate(setup.Client.Id));

        var history = setup.Appointments.GetById(original.Id);
        Assert.NotNull(history);
        Assert.Equal(AppointmentStatus.Canceled, history.Status);
        Assert.Equal(setup.Client.Id, history.UserId);
        Assert.Equal("Private client note", history.Notes);
        Assert.NotNull(history.CanceledAt);

        var reopened = Assert.Single(
            setup.Appointments.GetAll().Where(item =>
                item.Status == AppointmentStatus.Available &&
                item.StartDateTime == start));

        Assert.NotEqual(original.Id, reopened.Id);
        Assert.Equal(end, reopened.EndDateTime);
        Assert.Equal(setup.Provider.Id, reopened.ProviderId);
        Assert.Equal("Test clinic", reopened.Location);
        Assert.Null(reopened.UserId);
        Assert.True(string.IsNullOrEmpty(reopened.Notes));
    }

    [Fact]
    public void Deactivate_LeavesPastBookingsUnchanged()
    {
        using var setup = new Setup();
        var past = setup.Booking(-2);

        Assert.IsType<OkObjectResult>(
            setup.Controller.Deactivate(setup.Client.Id));

        var retained = setup.Appointments.GetById(past.Id);
        Assert.NotNull(retained);
        Assert.Equal(AppointmentStatus.Booked, retained.Status);
        Assert.Equal(setup.Client.Id, retained.UserId);
        Assert.Equal("Private client note", retained.Notes);
        Assert.Null(retained.CanceledAt);

        Assert.DoesNotContain(
            setup.Appointments.GetAll(),
            item => item.Status == AppointmentStatus.Available);
    }

    [Fact]
    public void Deactivate_NotifiesProvider_AndRecordsAdminActivity()
    {
        using var setup = new Setup();
        var booking = setup.Booking(2);

        Assert.IsType<OkObjectResult>(
            setup.Controller.Deactivate(setup.Client.Id));

        var notification = Assert.Single(
            setup.Notifications.GetAll(setup.Provider.Id)
                .Where(item => item.AppointmentId == booking.Id));

        Assert.Contains("Jane Doe", notification.Reason ?? "");
        Assert.Contains(
            booking.StartDateTime.ToString("u"),
            notification.Reason ?? "");
        Assert.Contains(
            "deactivated",
            (notification.Reason ?? "").ToLowerInvariant());

        Assert.Contains(
            setup.Notifications.GetAll(setup.Admin.Id),
            item => item.Event == "account-deactivated" &&
                item.Message.Contains(setup.Client.Username) &&
                item.Message.Contains(setup.Admin.Username));
    }

    [Fact]
    public void Deactivate_RepeatedRequest_DoesNotDuplicateAvailability()
    {
        using var setup = new Setup();
        setup.Booking(2);

        Assert.IsType<OkObjectResult>(
            setup.Controller.Deactivate(setup.Client.Id));
        Assert.IsType<OkObjectResult>(
            setup.Controller.Deactivate(setup.Client.Id));

        Assert.Single(
            setup.Appointments.GetAll()
                .Where(item => item.Status == AppointmentStatus.Available));
    }

    [Fact]
    public void Deactivate_RejectsNonAdminCaller()
    {
        using var setup = new Setup();

        setup.Controller.HttpContext.User =
            new ClaimsPrincipal(new ClaimsIdentity(
                new[]
                {
                    new Claim(
                        ClaimTypes.NameIdentifier,
                        setup.Client.Id)
                },
                "Test"));

        Assert.IsType<ForbidResult>(
            setup.Controller.Deactivate(setup.Client.Id));

        Assert.True(setup.Users.GetById(setup.Client.Id)!.IsActive);
    }
}