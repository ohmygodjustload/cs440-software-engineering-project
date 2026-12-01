using AppointmentScheduler.Api.Auth;
using AppointmentScheduler.Api.Controllers;
using AppointmentScheduler.Api.Models;
using AppointmentScheduler.Api.Stores;
using Microsoft.AspNetCore.Mvc;

namespace AppointmentScheduler.Api.Tests.Controllers;

public class AdminControllerAppointmentsTests
{
    private sealed class FakeUser(string? id) : ICurrentUser
    {
        public string? UserId => id;
    }

    private static AdminController Make(
        InMemoryAppointmentStore? appointments = null,
        InMemoryUserStore? users = null) =>
        new(
            users ?? new InMemoryUserStore(),
            appointments ?? new InMemoryAppointmentStore(),
            new InMemoryActivityStore(),
            new FakeUser(SeedIds.AdminUser));

    private static Appointment Booked(
        InMemoryAppointmentStore store,
        string title,
        string providerName,
        string? userId = null)
    {
        return store.Add(new Appointment
        {
            Title = title,
            ProviderId = SeedIds.ProviderUser,
            ProviderName = providerName,
            UserId = userId,
            StartDateTime = DateTimeOffset.UtcNow.AddDays(1),
            EndDateTime = DateTimeOffset.UtcNow.AddDays(1).AddHours(1),
            Status = AppointmentStatus.Booked
        });
    }

    private static List<Appointment> OkList(ActionResult<IReadOnlyList<Appointment>> result)
    {
        return Assert.IsType<List<Appointment>>(
            Assert.IsType<OkObjectResult>(result.Result).Value);
    }

    [Fact]
    public void Appointments_SearchByClient_MatchesClientNameOnly()
    {
        // Jane Porter is a client in the seed store. A provider happens to share her name.
        var appointments = new InMemoryAppointmentStore();
        var clientAppt = Booked(appointments, "Checkup", "Dr. Other", SeedIds.ClientUser);
        Booked(appointments, "Cleaning", "Jane Porter", null); // provider named Jane Porter, no client

        var items = OkList(Make(appointments).Appointments(
            search: "Jane Porter", searchBy: "client"));

        Assert.Single(items);
        Assert.Equal(clientAppt.Id, items[0].Id);
    }

    [Fact]
    public void Appointments_SearchByClient_ExcludesProviderSharingTheName()
    {
        // Duplicate-name scenario: a client and a provider are both named John Smith.
        var users = new InMemoryUserStore();
        users.Add(new User
        {
            Id = "client-john-smith",
            FirstName = "John",
            LastName = "Smith",
            Username = "jsmith.client",
            IsClient = true,
            IsActive = true
        });
        var appointments = new InMemoryAppointmentStore();
        var bothAppt = Booked(appointments, "Exam", "John Smith", "client-john-smith");
        Booked(appointments, "Exam", "John Smith", null); // provider John Smith, no client

        var clientItems = OkList(Make(appointments, users).Appointments(
            search: "John Smith", searchBy: "client"));
        Assert.Single(clientItems);
        Assert.Equal(bothAppt.Id, clientItems[0].Id);

        var providerItems = OkList(Make(appointments, users).Appointments(
            search: "John Smith", searchBy: "provider"));
        Assert.Equal(2, providerItems.Count);
    }

    [Fact]
    public void Appointments_SearchByClient_IsCaseInsensitive()
    {
        var appointments = new InMemoryAppointmentStore();
        Booked(appointments, "Checkup", "Dr. Other", SeedIds.ClientUser);

        var items = OkList(Make(appointments).Appointments(
            search: "jane porter", searchBy: "client"));
        Assert.Single(items);
    }

    [Fact]
    public void Appointments_SearchByProvider_MatchesProviderName()
    {
        var appointments = new InMemoryAppointmentStore();
        var providerAppt = Booked(appointments, "Checkup", "Jane Porter", SeedIds.ClientUser);
        Booked(appointments, "Cleaning", "Dr. Other", null);

        var items = OkList(Make(appointments).Appointments(
            search: "Jane Porter", searchBy: "provider"));

        Assert.Single(items);
        Assert.Equal(providerAppt.Id, items[0].Id);
    }

    [Fact]
    public void Appointments_SearchByAppointment_MatchesTitle()
    {
        var appointments = new InMemoryAppointmentStore();
        var titledAppt = Booked(appointments, "Physical Exam", "Dr. Other", SeedIds.ClientUser);
        Booked(appointments, "Teeth Cleaning", "Dr. Other", null);

        var items = OkList(Make(appointments).Appointments(
            search: "Physical", searchBy: "appointment"));

        Assert.Single(items);
        Assert.Equal(titledAppt.Id, items[0].Id);
    }

    [Fact]
    public void Appointments_SearchByAny_MatchesCombinedFields()
    {
        var appointments = new InMemoryAppointmentStore();
        Booked(appointments, "Physical Exam", "Dr. Other", SeedIds.ClientUser);

        var items = OkList(Make(appointments).Appointments(
            search: "Physical", searchBy: "any"));
        Assert.Single(items);
    }

    [Fact]
    public void Appointments_SearchByDefault_AnyWhenOmitted()
    {
        var appointments = new InMemoryAppointmentStore();
        Booked(appointments, "Physical Exam", "Dr. Other", SeedIds.ClientUser);

        var items = OkList(Make(appointments).Appointments(search: "Physical"));
        Assert.Single(items);
    }

    [Fact]
    public void Appointments_InvalidSearchBy_ReturnsBadRequest()
    {
        var result = Make().Appointments(search: "x", searchBy: "not-a-mode");
        Assert.IsType<BadRequestObjectResult>(result.Result);
    }

    [Fact]
    public void Appointments_SearchByClient_EmptySearch_ReturnsAll()
    {
        var appointments = new InMemoryAppointmentStore();
        Booked(appointments, "Checkup", "Dr. Other", SeedIds.ClientUser);
        Booked(appointments, "Cleaning", "Dr. Other", null);

        var items = OkList(Make(appointments).Appointments(search: "", searchBy: "client"));
        Assert.Equal(2, items.Count);
    }
}
